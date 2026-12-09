import { store } from '@davstack/store';

import { type TSyncNamespace } from '@/domain/account/contracts';
import { type IFeatureAccessResponse } from '@/domain/featureAccess/contracts';

import { type TAccountAuthPurpose } from '@/features/account/client/workspace/authContracts';
import type {
	IAccountOAuthGrantInitialData,
	IAccountSessionInitialData,
	IAccountUserProfile,
	IAccountWebauthnInitialData,
} from '@/features/account/contracts';
import type { IAccountSyncMeta } from '@/features/account/sync/contracts';
import type { ISyncConflictItem } from '@/features/account/sync/types';
import {
	pushOverlayChild,
	requestOverlayClose,
	requestOverlayOpen,
	setExternallyOwnedOverlayRequested,
} from '@/features/overlays/client';
import type { TOverlayId } from '@/features/overlays/contracts';

import { createPersistMiddleware } from '@/infrastructure/browser/storage/createPersistMiddleware';

import { getPathnameWithoutLocalePrefix } from '@/shared/i18n/routeLocales';

export type TAccountBootstrapStatus =
	'anonymous' | 'disabled' | 'error' | 'loggedIn' | 'unknown';

export type TAccountSyncResult = 'failed' | 'idle' | 'partial' | 'success';

export type TAccountSyncConflictResolutionReadiness =
	| 'busy'
	| 'ready'
	| 'recovering'
	| 'stale'
	| 'storage-unavailable'
	| 'unsupported';

export interface IAccountEmailVerificationGateAcknowledgement {
	revision: number;
	userId: string;
}

const ACCOUNT_STORE_VERSION = { initial: 0 } as const;

const state = {
	persistence: {},
	shared: {
		accountModal: {
			authPurpose: 'default' as TAccountAuthPurpose,
			closeAfterAuthentication: false,
			isOpen: false,
		},
		adminCsrfToken: null as string | null,
		adminNavigationScrollTop: 0,
		adminSidebarCollapsed: false,
		bootstrapStatus: 'unknown' as TAccountBootstrapStatus,
		csrfToken: null as string | null,
		emailVerificationEnabled: false,
		emailVerificationGateAcknowledgement:
			null as IAccountEmailVerificationGateAcknowledgement | null,
		emailVerificationGateOpen: false,
		featureAccess: null as IFeatureAccessResponse | null,
		hasPassword: false,
		isBootstrapped: false,
		isLoggedIn: false,
		oauthGrantInitialData: null as IAccountOAuthGrantInitialData | null,
		passwordMustChange: false,
		sessionInitialData: null as IAccountSessionInitialData | null,
		sync: {
			autoResolvingNamespaces: [] as TSyncNamespace[],
			canRetry: false,
			conflicts: [] as ISyncConflictItem[],
			failedAttempts: 0,
			hasIsolatedState: false,
			isSyncing: false,
			lastError: null as string | null,
			lastResult: null as TAccountSyncResult | null,
			lastSyncedAt: null as number | null,
			meta: null as IAccountSyncMeta | null,
			pendingCount: 0,
			queueRevision: 0,
			remoteConflictNamespaces: [] as TSyncNamespace[],
			resolutionReadiness: {} as Partial<
				Record<TSyncNamespace, TAccountSyncConflictResolutionReadiness>
			>,
		},
		user: null as IAccountUserProfile | null,
		webauthnInitialData: null as IAccountWebauthnInitialData | null,
	},
};

type TAccountPersistedState = Pick<typeof state, 'persistence'>;

export function checkAccountEmailVerificationRequired(
	user: IAccountUserProfile | null,
	emailVerificationEnabled: boolean,
	emailVerificationGateOpen = false
) {
	return (
		emailVerificationGateOpen ||
		(user?.email_verification.status === 'unverified' &&
			emailVerificationEnabled)
	);
}

export function checkAccountEmailVerificationGateAcknowledged(
	user: IAccountUserProfile | null,
	acknowledgement: IAccountEmailVerificationGateAcknowledgement | null
) {
	if (user === null) {
		return false;
	}
	if (acknowledgement?.userId !== user.id) {
		return false;
	}

	const { revision, status } = user.email_verification;
	return (
		revision < acknowledgement.revision ||
		(revision === acknowledgement.revision && status === 'verified')
	);
}

export function shouldBypassAccountWorkspaceBlockerForPath(pathname: string) {
	const pathnameWithoutLocalePrefix =
		getPathnameWithoutLocalePrefix(pathname);
	return (
		pathnameWithoutLocalePrefix === '/account/email-verification' ||
		pathnameWithoutLocalePrefix.startsWith(
			'/account/email-verification/'
		) ||
		pathnameWithoutLocalePrefix === '/account/password-reset' ||
		pathnameWithoutLocalePrefix.startsWith('/account/password-reset/')
	);
}

export function shouldBypassAccountEmailVerificationGateForPath(
	pathname: string
) {
	const pathnameWithoutLocalePrefix =
		getPathnameWithoutLocalePrefix(pathname);
	const [firstPathSegment = ''] = pathnameWithoutLocalePrefix
		.split('/')
		.slice(1);
	return (
		firstPathSegment === 'admin' ||
		shouldBypassAccountWorkspaceBlockerForPath(pathname)
	);
}

function syncEmailVerificationGateState(
	user: IAccountUserProfile | null,
	emailVerificationEnabled: boolean,
	currentGateOpen: boolean,
	acknowledgement: IAccountEmailVerificationGateAcknowledgement | null
) {
	const { pathname } = globalThis.location;
	const shouldBypassGate =
		shouldBypassAccountEmailVerificationGateForPath(pathname);
	const isAcknowledged = checkAccountEmailVerificationGateAcknowledged(
		user,
		acknowledgement
	);
	const shouldKeepOpenForConfirmation =
		!shouldBypassGate &&
		emailVerificationEnabled &&
		user?.email_verification.status === 'verified' &&
		currentGateOpen &&
		!isAcknowledged;
	const nextGateOpen =
		!shouldBypassGate &&
		emailVerificationEnabled &&
		!isAcknowledged &&
		(user?.email_verification.status === 'unverified' ||
			shouldKeepOpenForConfirmation);

	setExternallyOwnedOverlayRequested(
		'account.email-verification-required',
		nextGateOpen
	);
	return nextGateOpen;
}

export const accountStore = store(state, {
	middlewares: [
		createPersistMiddleware<typeof state, TAccountPersistedState>({
			name: 'account-storage',
			partialize: (currentStore): TAccountPersistedState => ({
				persistence: currentStore.persistence,
			}),
			version: ACCOUNT_STORE_VERSION.initial,
		}),
	],
}).actions((currentStore) => ({
	acknowledgeEmailVerificationGate(
		acknowledgement?: IAccountEmailVerificationGateAcknowledgement | null
	) {
		const user = currentStore.shared.user.get();
		const nextAcknowledgement =
			acknowledgement ??
			(user === null
				? null
				: {
						revision: user.email_verification.revision,
						userId: user.id,
					});
		currentStore.shared.emailVerificationGateAcknowledgement.set(
			nextAcknowledgement
		);
		currentStore.shared.emailVerificationGateOpen.set(
			syncEmailVerificationGateState(
				user,
				currentStore.shared.emailVerificationEnabled.get(),
				false,
				nextAcknowledgement
			)
		);
	},
	closeAccountModal() {
		currentStore.shared.accountModal.isOpen.set(false);
		currentStore.shared.accountModal.closeAfterAuthentication.set(false);
		currentStore.shared.accountModal.authPurpose.set('default');
		requestOverlayClose('account.main');
	},
	closeAccountModalAfterAuthentication() {
		if (!currentStore.shared.accountModal.closeAfterAuthentication.get()) {
			return false;
		}
		currentStore.shared.accountModal.isOpen.set(false);
		currentStore.shared.accountModal.closeAfterAuthentication.set(false);
		currentStore.shared.accountModal.authPurpose.set('default');
		requestOverlayClose('account.main');
		return true;
	},
	openAccountModal(
		parentId?: TOverlayId,
		authPurpose: TAccountAuthPurpose = 'default'
	) {
		currentStore.shared.accountModal.closeAfterAuthentication.set(false);
		currentStore.shared.accountModal.authPurpose.set(authPurpose);
		const onActivate = () => {
			currentStore.shared.accountModal.isOpen.set(true);
		};
		return parentId === undefined
			? requestOverlayOpen('account.main', { onActivate })
			: pushOverlayChild({
					childId: 'account.main',
					onOpenChild: onActivate,
					parentId,
				});
	},
	openAccountModalAfterAuthentication(parentId?: TOverlayId) {
		currentStore.shared.accountModal.closeAfterAuthentication.set(true);
		const onActivate = () => {
			currentStore.shared.accountModal.isOpen.set(true);
		};
		return parentId === undefined
			? requestOverlayOpen('account.main', { onActivate })
			: pushOverlayChild({
					childId: 'account.main',
					onOpenChild: onActivate,
					parentId,
				});
	},
	setEmailVerificationEnabled(value: boolean) {
		currentStore.shared.emailVerificationEnabled.set(value);
		currentStore.shared.emailVerificationGateOpen.set(
			syncEmailVerificationGateState(
				currentStore.shared.user.get(),
				value,
				currentStore.shared.emailVerificationGateOpen.get(),
				currentStore.shared.emailVerificationGateAcknowledgement.get()
			)
		);
	},
	setPasswordMustChange(value: boolean) {
		currentStore.shared.passwordMustChange.set(value);
		setExternallyOwnedOverlayRequested('account.password-required', value);
	},
	syncEmailVerificationGate() {
		currentStore.shared.emailVerificationGateOpen.set(
			syncEmailVerificationGateState(
				currentStore.shared.user.get(),
				currentStore.shared.emailVerificationEnabled.get(),
				currentStore.shared.emailVerificationGateOpen.get(),
				currentStore.shared.emailVerificationGateAcknowledgement.get()
			)
		);
	},
}));
