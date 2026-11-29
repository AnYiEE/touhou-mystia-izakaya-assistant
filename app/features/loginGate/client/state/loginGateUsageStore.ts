'use client';

import { store } from '@davstack/store';

import type { TLoginGateModuleKey } from '@/domain/loginGate/contracts';
import {
	LOGIN_GATE_LIMIT_MAX,
	checkLoginGateModuleKey,
} from '@/domain/loginGate/registry';

import { accountGate } from '@/features/account/client/accountGate';
import { accountStore } from '@/features/account/client/state/accountStore';
import {
	getLoginGateSessionSnapshot,
	writeLoginGatePromptSuppression,
} from '@/features/loginGate/client/session/loginGateSessionRuntime';
import { getLoginGatePolicySnapshot } from '@/features/loginGate/client/state/loginGatePolicyStore';
import {
	type TLoginGateAccessMode,
	evaluateLoginGateWindow,
} from '@/features/loginGate/client/state/loginGateWindow';
import { getOverlayCoordinatorSnapshot } from '@/features/overlays/client/store';

import { createStoreSyncMiddleware } from '@/infrastructure/browser/crossTab/createStoreSyncMiddleware';
import { createPersistMiddleware } from '@/infrastructure/browser/storage/createPersistMiddleware';
import { getSafeStorageMode } from '@/infrastructure/browser/storage/safeStorage';
import { PUBLIC_RUNTIME_CONFIG } from '@/infrastructure/environment/publicRuntimeConfig';

import { isObjectTagRecord } from '@/shared/utilities/objects/isObjectTagRecord';

const LOGIN_GATE_USAGE_STORAGE_KEY = 'login-gate-usage';
const LOGIN_GATE_USAGE_STORAGE_VERSION = 1;
const MAX_TIMER_DELAY_MS = 2_147_483_647;

export interface ILoginGateModuleUsage {
	eventTimestamps: number[];
	revision: number;
}

interface ILoginGatePersistedState {
	modules: Partial<Record<TLoginGateModuleKey, ILoginGateModuleUsage>>;
}

interface ILoginGateUsageStoreState {
	persistence: ILoginGatePersistedState;
}

interface ILoginGatePersistedReadResult {
	invalidModules: ReadonlySet<TLoginGateModuleKey>;
	state: ILoginGatePersistedState;
}

export type { TLoginGateAccessMode } from '@/features/loginGate/client/state/loginGateWindow';

export interface ILoginGateAccessResult {
	canSuppress: boolean;
	didCountEvent: boolean;
	isReevaluable: boolean;
	mode: TLoginGateAccessMode;
	nextRecoveryAt: null | number;
	shouldReevaluateWhileFull: boolean;
}

function createEmptyPersistedState(): ILoginGatePersistedState {
	return { modules: {} };
}

function normalizeTimestamps(value: unknown): number[] | null {
	if (!Array.isArray(value) || value.length > LOGIN_GATE_LIMIT_MAX) {
		return null;
	}
	const timestamps: number[] = [];
	for (const timestamp of value) {
		if (
			typeof timestamp !== 'number' ||
			!Number.isSafeInteger(timestamp) ||
			timestamp < 0
		) {
			return null;
		}
		timestamps.push(timestamp);
	}
	return timestamps.sort((left, right) => left - right);
}

function normalizePersistedState(
	value: unknown
): ILoginGatePersistedReadResult | null {
	if (!isObjectTagRecord(value)) {
		return null;
	}
	const modulesValue = value['modules'];
	if (!isObjectTagRecord(modulesValue)) {
		return null;
	}

	const modules: Partial<Record<TLoginGateModuleKey, ILoginGateModuleUsage>> =
		{};
	const invalidModules = new Set<TLoginGateModuleKey>();
	for (const [key, moduleValue] of Object.entries(modulesValue)) {
		if (!checkLoginGateModuleKey(key)) {
			continue;
		}
		if (!isObjectTagRecord(moduleValue)) {
			invalidModules.add(key);
			continue;
		}
		const { eventTimestamps: eventTimestampsValue, revision } = moduleValue;
		const eventTimestamps = normalizeTimestamps(eventTimestampsValue);
		if (
			typeof revision !== 'number' ||
			!Number.isSafeInteger(revision) ||
			revision < 0 ||
			eventTimestamps === null
		) {
			invalidModules.add(key);
			continue;
		}
		modules[key] = { eventTimestamps, revision };
	}

	return { invalidModules, state: { modules } };
}

let invalidLoginGateUsageModules = new Set<TLoginGateModuleKey>();
let isLoginGateUsageStorageValid = true;
let isLoginGateUsageStoreHydrated = false;

function normalizeLoginGateUsagePersistence(value: unknown) {
	if (!isObjectTagRecord(value)) {
		isLoginGateUsageStorageValid = false;
		return createEmptyPersistedState();
	}
	const result = normalizePersistedState(value);
	if (result === null) {
		isLoginGateUsageStorageValid = false;
		return createEmptyPersistedState();
	}
	invalidLoginGateUsageModules = new Set(result.invalidModules);
	return result.state;
}

function mergeEventTimestamps(
	left: ReadonlyArray<number>,
	right: ReadonlyArray<number>
) {
	const timestamps = [...new Set([...left, ...right])].sort(
		(leftTimestamp, rightTimestamp) => leftTimestamp - rightTimestamp
	);
	return timestamps.length <= LOGIN_GATE_LIMIT_MAX
		? timestamps
		: timestamps.slice(-LOGIN_GATE_LIMIT_MAX);
}

function checkUsageEqual(
	left: ILoginGateModuleUsage | undefined,
	right: ILoginGateModuleUsage | undefined
) {
	if (left === undefined || right === undefined) {
		return left === right;
	}
	return (
		left.revision === right.revision &&
		left.eventTimestamps.length === right.eventTimestamps.length &&
		left.eventTimestamps.every(
			(timestamp, index) => timestamp === right.eventTimestamps[index]
		)
	);
}

export function mergeLoginGateUsageModules(
	currentModules: Partial<Record<TLoginGateModuleKey, ILoginGateModuleUsage>>,
	incomingModules: Partial<Record<TLoginGateModuleKey, ILoginGateModuleUsage>>
) {
	const mergedModules = { ...currentModules };
	let isChanged = false;
	for (const [key, incomingUsage] of Object.entries(incomingModules)) {
		if (!checkLoginGateModuleKey(key)) {
			continue;
		}
		const currentUsage = currentModules[key];
		if (currentUsage === undefined) {
			mergedModules[key] = incomingUsage;
			isChanged = true;
			continue;
		}
		if (incomingUsage.revision < currentUsage.revision) {
			continue;
		}
		const nextUsage =
			incomingUsage.revision > currentUsage.revision
				? incomingUsage
				: {
						eventTimestamps: mergeEventTimestamps(
							currentUsage.eventTimestamps,
							incomingUsage.eventTimestamps
						),
						revision: currentUsage.revision,
					};
		if (!checkUsageEqual(currentUsage, nextUsage)) {
			mergedModules[key] = nextUsage;
			isChanged = true;
		}
	}
	return isChanged ? mergedModules : currentModules;
}

function normalizeUsageStoreRemoteState(value: unknown) {
	if (
		!isObjectTagRecord(value) ||
		!isObjectTagRecord(value['persistence']) ||
		!isObjectTagRecord(value['persistence']['modules'])
	) {
		return null;
	}
	const result = normalizePersistedState({
		modules: value['persistence']['modules'],
	});
	if (result === null || result.invalidModules.size > 0) {
		return null;
	}
	return { persistence: { modules: result.state.modules } };
}

const loginGateRemoteStateApplicationGuard = {
	checkApplyingRemoteState() {
		return false;
	},
};

export const loginGateUsageStore = store<ILoginGateUsageStoreState>(
	{ persistence: createEmptyPersistedState() },
	{
		middlewares: PUBLIC_RUNTIME_CONFIG.isAccountFeatureClientEnabled
			? [
					createStoreSyncMiddleware<{
						persistence: {
							modules: Partial<
								Record<
									TLoginGateModuleKey,
									ILoginGateModuleUsage
								>
							>;
						};
					}>({
						mergeRemoteState(currentState, remoteState) {
							return {
								...currentState,
								persistence: {
									modules: mergeLoginGateUsageModules(
										currentState.persistence.modules,
										remoteState.persistence?.modules ?? {}
									),
								},
							};
						},
						name: 'login-gate-usage',
						normalizeRemoteState: normalizeUsageStoreRemoteState,
						remoteStateApplicationGuard:
							loginGateRemoteStateApplicationGuard,
						storeVersion: LOGIN_GATE_USAGE_STORAGE_VERSION,
						watch: ['persistence.modules'],
					}),
					createPersistMiddleware<ILoginGateUsageStoreState>({
						name: LOGIN_GATE_USAGE_STORAGE_KEY,
						normalize: normalizeLoginGateUsagePersistence,
						onRehydrateStorage: () => (_state, error) => {
							if (error !== undefined) {
								isLoginGateUsageStorageValid = false;
							}
							isLoginGateUsageStoreHydrated = true;
						},
						partialize: (currentStore) => ({
							persistence: currentStore.persistence,
						}),
						version: LOGIN_GATE_USAGE_STORAGE_VERSION,
					}),
				]
			: [],
	}
);

function setUsageModules(
	modules: Partial<Record<TLoginGateModuleKey, ILoginGateModuleUsage>>
) {
	const currentModules = loginGateUsageStore.persistence.modules.get();
	const mergedModules = mergeLoginGateUsageModules(currentModules, modules);
	if (mergedModules !== currentModules) {
		loginGateUsageStore.persistence.modules.set(mergedModules);
	}
}

function createFullResult(
	isReevaluable: boolean,
	canSuppress = true,
	shouldReevaluateWhileFull = false
): ILoginGateAccessResult {
	return {
		canSuppress,
		didCountEvent: false,
		isReevaluable,
		mode: 'full',
		nextRecoveryAt: null,
		shouldReevaluateWhileFull,
	};
}

function resolveGlobalBypass() {
	if (!PUBLIC_RUNTIME_CONFIG.isAccountFeatureClientEnabled) {
		return { isBypass: true, isReevaluable: false };
	}
	const account = accountGate.getSnapshot();
	if (!account.isBootstrapComplete || account.isBootstrapError) {
		return { isBypass: true, isReevaluable: true };
	}
	if (
		account.isDisabled ||
		account.isAuthenticated ||
		accountStore.shared.isLoggedIn.get()
	) {
		return { isBypass: true, isReevaluable: false };
	}
	if (getOverlayCoordinatorSnapshot().isTutorialActive) {
		return { isBypass: true, isReevaluable: false };
	}
	return { isBypass: false, isReevaluable: true };
}

function readCurrentPolicy(moduleKey: TLoginGateModuleKey) {
	const policy = getLoginGatePolicySnapshot();
	if (policy === null) {
		return null;
	}
	return { module: policy.modules[moduleKey], policy };
}

// This is a visual gate, not an authorization boundary. Concurrent tabs can
// briefly over-allow when one remaining use is consumed at the same time.
// Cross-tab broadcasts converge the already-open UI from the latest record.
function evaluatePersistedAccess({
	moduleKey,
	now,
	shouldCount,
}: {
	moduleKey: TLoginGateModuleKey;
	now: number;
	shouldCount: boolean;
}): ILoginGateAccessResult {
	const currentPolicy = readCurrentPolicy(moduleKey);
	if (currentPolicy === null) {
		return createFullResult(true, true, true);
	}
	if (
		!isLoginGateUsageStoreHydrated ||
		!isLoginGateUsageStorageValid ||
		invalidLoginGateUsageModules.has(moduleKey)
	) {
		return createFullResult(false);
	}
	const persisted = loginGateUsageStore.persistence.modules.get();

	const usage = persisted[moduleKey];
	const nextRevision = currentPolicy.module.revision;
	if (usage !== undefined && usage.revision > nextRevision) {
		return createFullResult(true, true, true);
	}
	const isRevisionCurrent = usage?.revision === nextRevision;
	const eventTimestamps = isRevisionCurrent ? [...usage.eventTimestamps] : [];

	if (!currentPolicy.policy.enabled || !currentPolicy.module.enabled) {
		if (!isRevisionCurrent) {
			setUsageModules({
				...persisted,
				[moduleKey]: { eventTimestamps, revision: nextRevision },
			});
			if (getSafeStorageMode() !== 'local') {
				return createFullResult(false);
			}
		}
		return createFullResult(true, true, true);
	}

	const evaluation = evaluateLoginGateWindow({
		eventTimestamps,
		limitCount: currentPolicy.module.limit_count,
		now,
		shouldCount,
		windowSeconds: currentPolicy.module.window_seconds,
	});
	setUsageModules({
		...persisted,
		[moduleKey]: {
			eventTimestamps: evaluation.eventTimestamps,
			revision: nextRevision,
		},
	});
	if (getSafeStorageMode() !== 'local') {
		return createFullResult(false);
	}

	return {
		canSuppress: !currentPolicy.module.force_login,
		didCountEvent: evaluation.didCountEvent,
		isReevaluable: true,
		mode: evaluation.mode,
		nextRecoveryAt: evaluation.nextRecoveryAt,
		shouldReevaluateWhileFull: false,
	};
}

export function evaluateLoginGateAccess({
	moduleKey,
	shouldCount,
}: {
	moduleKey: TLoginGateModuleKey;
	shouldCount: boolean;
}): ILoginGateAccessResult {
	const initialBypass = resolveGlobalBypass();
	if (initialBypass.isBypass) {
		return createFullResult(
			initialBypass.isReevaluable,
			true,
			initialBypass.isReevaluable
		);
	}
	const initialPolicy = readCurrentPolicy(moduleKey);
	if (initialPolicy === null) {
		return createFullResult(true, true, true);
	}
	const session = getLoginGateSessionSnapshot();
	const shouldIgnoreSessionSuppression =
		initialPolicy.policy.enabled &&
		initialPolicy.module.enabled &&
		initialPolicy.module.force_login;
	if (
		!shouldIgnoreSessionSuppression &&
		(!session.isAvailable || session.isLoginPromptSuppressed)
	) {
		return createFullResult(false);
	}
	if (getSafeStorageMode() !== 'local') {
		return createFullResult(false);
	}

	return evaluatePersistedAccess({ moduleKey, now: Date.now(), shouldCount });
}

export function suppressLoginGatePrompt(): boolean {
	if (!getLoginGateSessionSnapshot().isAvailable) {
		return false;
	}
	return writeLoginGatePromptSuppression();
}

export function getLoginGateRecoveryTimerDelay(
	nextRecoveryAt: null | number,
	now = Date.now()
) {
	if (nextRecoveryAt === null) {
		return null;
	}
	return Math.min(MAX_TIMER_DELAY_MS, Math.max(1, nextRecoveryAt - now));
}
