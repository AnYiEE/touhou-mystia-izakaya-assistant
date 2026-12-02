'use client';

import { usePathname } from 'next/navigation';

import { SYNC_NAMESPACE_MAP } from '@/domain/account/contracts';

import AccountEmailVerificationModal from '@/features/account/emailVerification/client/AccountEmailVerificationModal';

import {
	bootstrapAccount,
	startAccountBootstrapRetryClient,
} from './bootstrap';
import AccountModal from './components/AccountModal';
import AccountPasswordMustChangeModal from './components/AccountPasswordMustChangeModal';
import AccountWorkspaceSessionModal, {
	AccountWorkspaceLegalRequiredModal,
} from './components/AccountWorkspaceSessionModal';
import AccountConflictModal from './components/accountConflict/AccountConflictModal';
import AccountLogoutRecoveryModal from './components/accountManager/AccountLogoutRecoveryModal';
import type { IStartAccountFeatureClientsOptions } from './featureClient.types';
import {
	accountStore,
	checkAccountEmailVerificationRequired,
	shouldBypassAccountWorkspaceBlockerForPath,
} from './state/accountStore';
import { checkAccountSyncClientReady } from './sync/clientReadiness';
import {
	enqueueAccountSyncLocalSnapshotReconcile,
	startAccountStoreSyncWatchers,
} from './sync/doubleWrite';
import { takeOverLocalAccountData } from './sync/localTakeover';
import { readAccountSyncMeta } from './sync/snapshot';
import { startAccountSyncClient } from './sync/syncClient';
import { startAccountWorkspaceCoordinationClient } from './workspace/coordination';
import { workspaceStore } from './workspace/workspaceStore';

const LOCAL_TAKEOVER_RETRY_DELAYS_MS = [
	5000, 15_000, 30_000, 60_000, 300_000,
] as const;

export function startAccountFeatureClients({
	skipInitialBootstrap = false,
}: IStartAccountFeatureClientsOptions = {}) {
	const stopAccountWorkspaceCoordinationClient =
		startAccountWorkspaceCoordinationClient();
	let stopAccountStoreSyncWatchers: (() => void) | null = null;
	let stopAccountSyncClient: (() => void) | null = null;
	let activeLocalTakeoverKey: string | null = null;
	let localTakeoverRetryTimer: ReturnType<typeof setTimeout> | null = null;
	let localTakeoverRetryAttempt = 0;
	let observedLocalTakeoverKey: string | null = null;
	let isStopped = false;
	let reconcileReadyClients = () => {};
	const completedLocalTakeovers = new Set<string>();
	const stopReadyClients = () => {
		stopAccountSyncClient?.();
		stopAccountStoreSyncWatchers?.();
		stopAccountSyncClient = null;
		stopAccountStoreSyncWatchers = null;
	};
	const startReadyClients = () => {
		if (stopAccountStoreSyncWatchers !== null) {
			return;
		}
		stopAccountStoreSyncWatchers = startAccountStoreSyncWatchers();
		Object.values(SYNC_NAMESPACE_MAP).forEach((namespace) => {
			enqueueAccountSyncLocalSnapshotReconcile(namespace);
		});
		stopAccountSyncClient = startAccountSyncClient();
	};
	const clearLocalTakeoverRetry = () => {
		if (localTakeoverRetryTimer !== null) {
			clearTimeout(localTakeoverRetryTimer);
			localTakeoverRetryTimer = null;
		}
	};
	function scheduleLocalTakeoverRetry() {
		if (localTakeoverRetryTimer !== null || !globalThis.navigator.onLine) {
			return;
		}
		const retryDelay =
			LOCAL_TAKEOVER_RETRY_DELAYS_MS[
				Math.min(
					localTakeoverRetryAttempt,
					LOCAL_TAKEOVER_RETRY_DELAYS_MS.length - 1
				)
			];
		localTakeoverRetryAttempt += 1;
		localTakeoverRetryTimer = setTimeout(() => {
			localTakeoverRetryTimer = null;
			reconcileReadyClients();
		}, retryDelay);
	}
	reconcileReadyClients = () => {
		if (isStopped) {
			return;
		}
		const bootstrapStatus = accountStore.shared.bootstrapStatus.get();
		const user = accountStore.shared.user.get();
		const isEmailVerificationRequired =
			checkAccountEmailVerificationRequired(
				user,
				accountStore.shared.emailVerificationEnabled.get(),
				accountStore.shared.emailVerificationGateOpen.get()
			);
		const isReady = checkAccountSyncClientReady({
			bootstrapStatus,
			isAuthReconciled: workspaceStore.isAuthReconciled.get(),
			isBootstrapped: accountStore.shared.isBootstrapped.get(),
			isEmailVerificationRequired,
			isWorkspaceReady: workspaceStore.isReady.get(),
			phase: workspaceStore.phase.get(),
		});
		if (!isReady) {
			stopReadyClients();
			return;
		}
		const shouldPrepareLocalData =
			bootstrapStatus === 'loggedIn' &&
			user !== null &&
			accountStore.shared.featureAccess.get()?.modules['account.sync']
				?.allowed === true &&
			readAccountSyncMeta(user.id) === null;
		const localTakeoverKey =
			user === null ? null : `${user.id}:${user.state_epoch}`;
		if (localTakeoverKey === null) {
			observedLocalTakeoverKey = null;
			localTakeoverRetryAttempt = 0;
			clearLocalTakeoverRetry();
			completedLocalTakeovers.clear();
		} else if (observedLocalTakeoverKey !== localTakeoverKey) {
			observedLocalTakeoverKey = localTakeoverKey;
			localTakeoverRetryAttempt = 0;
			clearLocalTakeoverRetry();
			completedLocalTakeovers.clear();
		}
		if (
			shouldPrepareLocalData &&
			localTakeoverKey !== null &&
			!completedLocalTakeovers.has(localTakeoverKey) &&
			activeLocalTakeoverKey === null
		) {
			if (!globalThis.navigator.onLine) {
				stopReadyClients();
				accountStore.shared.sync.lastError.set('local-takeover-failed');
				return;
			}
			stopReadyClients();
			activeLocalTakeoverKey = localTakeoverKey;
			void takeOverLocalAccountData()
				.then((didComplete) => {
					if (isStopped) {
						return false;
					}
					if (activeLocalTakeoverKey === localTakeoverKey) {
						activeLocalTakeoverKey = null;
					}
					const currentUser = accountStore.shared.user.get();
					const currentKey =
						currentUser === null
							? null
							: `${currentUser.id}:${currentUser.state_epoch}`;
					if (currentKey !== localTakeoverKey) {
						reconcileReadyClients();
						return didComplete;
					}
					if (didComplete) {
						completedLocalTakeovers.add(localTakeoverKey);
						localTakeoverRetryAttempt = 0;
						clearLocalTakeoverRetry();
						accountStore.shared.sync.lastError.set(null);
					} else {
						accountStore.shared.sync.lastError.set(
							'local-takeover-failed'
						);
						scheduleLocalTakeoverRetry();
					}
					reconcileReadyClients();
					return didComplete;
				})
				.catch(() => {
					if (isStopped) {
						return false;
					}
					if (activeLocalTakeoverKey === localTakeoverKey) {
						activeLocalTakeoverKey = null;
					}
					const currentUser = accountStore.shared.user.get();
					const currentKey =
						currentUser === null
							? null
							: `${currentUser.id}:${currentUser.state_epoch}`;
					if (currentKey !== localTakeoverKey) {
						reconcileReadyClients();
						return false;
					}
					accountStore.shared.sync.lastError.set(
						'local-takeover-failed'
					);
					scheduleLocalTakeoverRetry();
					reconcileReadyClients();
					return false;
				});
			return;
		}
		if (activeLocalTakeoverKey !== null) {
			return;
		}
		startReadyClients();
	};
	const stopWorkspaceSubscriptions = [
		workspaceStore.isReady.onChange(reconcileReadyClients),
		workspaceStore.isAuthReconciled.onChange(reconcileReadyClients),
		workspaceStore.owner.onChange(reconcileReadyClients),
		workspaceStore.phase.onChange(reconcileReadyClients),
		accountStore.shared.isBootstrapped.onChange(reconcileReadyClients),
		accountStore.shared.bootstrapStatus.onChange(reconcileReadyClients),
		accountStore.shared.emailVerificationEnabled.onChange(
			reconcileReadyClients
		),
		accountStore.shared.emailVerificationGateOpen.onChange(
			reconcileReadyClients
		),
		accountStore.shared.user.onChange(reconcileReadyClients),
	];

	reconcileReadyClients();
	if (!skipInitialBootstrap) {
		void bootstrapAccount();
	}
	const stopAccountBootstrapRetryClient = startAccountBootstrapRetryClient();
	const handleOnline = () => {
		localTakeoverRetryAttempt = 0;
		clearLocalTakeoverRetry();
		reconcileReadyClients();
	};
	globalThis.addEventListener('online', handleOnline);

	return () => {
		isStopped = true;
		stopAccountBootstrapRetryClient();
		globalThis.removeEventListener('online', handleOnline);
		clearLocalTakeoverRetry();
		stopReadyClients();
		stopWorkspaceSubscriptions.forEach((stopSubscription) => {
			stopSubscription();
		});
		stopAccountWorkspaceCoordinationClient();
	};
}

export function AccountFeatureModals({
	passwordResetEnabled,
}: {
	passwordResetEnabled: boolean;
}) {
	const pathname = usePathname();
	if (shouldBypassAccountWorkspaceBlockerForPath(pathname)) {
		return <AccountModal passwordResetEnabled={passwordResetEnabled} />;
	}

	return (
		<>
			<AccountPasswordMustChangeModal />
			<AccountEmailVerificationModal />
			<AccountConflictModal />
			<AccountLogoutRecoveryModal />
			<AccountWorkspaceSessionModal
				passwordResetEnabled={passwordResetEnabled}
			/>
			<AccountWorkspaceLegalRequiredModal />
			<AccountModal passwordResetEnabled={passwordResetEnabled} />
		</>
	);
}
