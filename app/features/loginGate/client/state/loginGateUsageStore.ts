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
import { withCrossTabLock } from '@/infrastructure/browser/crossTab/withCrossTabLock';
import {
	getSafeStorageMode,
	safeStorage,
} from '@/infrastructure/browser/storage/safeStorage';
import { PUBLIC_RUNTIME_CONFIG } from '@/infrastructure/environment/publicRuntimeConfig';
import { getLogSafeErrorCode } from '@/infrastructure/logging/errorCode';

import { isObjectTagRecord } from '@/shared/utilities/objects/isObjectTagRecord';

const LOGIN_GATE_USAGE_STORAGE_KEY = 'login-gate-usage-v1';
const LOGIN_GATE_USAGE_STORAGE_VERSION = 1;
const LOGIN_GATE_LOCK_NAME = 'login-gate-usage';
const LOGIN_GATE_LOCK_TTL_MS = 3000;
const MAX_TIMER_DELAY_MS = 2_147_483_647;

export interface ILoginGateModuleUsage {
	eventTimestamps: number[];
	revision: number;
}

interface ILoginGatePersistedState {
	modules: Partial<Record<TLoginGateModuleKey, ILoginGateModuleUsage>>;
	version: typeof LOGIN_GATE_USAGE_STORAGE_VERSION;
}

interface ILoginGatePersistedReadResult {
	invalidModules: ReadonlySet<TLoginGateModuleKey>;
	state: ILoginGatePersistedState;
}

export type { TLoginGateAccessMode } from '@/features/loginGate/client/state/loginGateWindow';

export interface ILoginGateAccessResult {
	canSuppress: boolean;
	isReevaluable: boolean;
	mode: TLoginGateAccessMode;
	nextRecoveryAt: null | number;
}

function createEmptyPersistedState(): ILoginGatePersistedState {
	return { modules: {}, version: LOGIN_GATE_USAGE_STORAGE_VERSION };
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
	if (value['version'] !== LOGIN_GATE_USAGE_STORAGE_VERSION) {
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

	return {
		invalidModules,
		state: { modules, version: LOGIN_GATE_USAGE_STORAGE_VERSION },
	};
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
		version: LOGIN_GATE_USAGE_STORAGE_VERSION,
	});
	return result === null
		? null
		: { persistence: { modules: result.state.modules } };
}

const loginGateRemoteStateApplicationGuard = {
	checkApplyingRemoteState() {
		return false;
	},
};
const EMPTY_LOGIN_GATE_USAGE_MODULES: Partial<
	Record<TLoginGateModuleKey, ILoginGateModuleUsage>
> = {};

export const loginGateUsageStore = store(
	{ persistence: { modules: EMPTY_LOGIN_GATE_USAGE_MODULES } },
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
						name: 'login-gate-usage',
						normalizeRemoteState: normalizeUsageStoreRemoteState,
						remoteStateApplicationGuard:
							loginGateRemoteStateApplicationGuard,
						storeVersion: LOGIN_GATE_USAGE_STORAGE_VERSION,
						watch: ['persistence.modules'],
					}),
				]
			: [],
	}
);

function readPersistedState(): ILoginGatePersistedReadResult | null {
	if (getSafeStorageMode() !== 'local') {
		return null;
	}
	const raw = safeStorage.getItem(LOGIN_GATE_USAGE_STORAGE_KEY);
	if (raw === null) {
		return {
			invalidModules: new Set(),
			state: createEmptyPersistedState(),
		};
	}
	try {
		return normalizePersistedState(JSON.parse(raw));
	} catch {
		return null;
	}
}

function writePersistedState(state: ILoginGatePersistedState) {
	if (getSafeStorageMode() !== 'local') {
		return false;
	}
	try {
		safeStorage.setItem(
			LOGIN_GATE_USAGE_STORAGE_KEY,
			JSON.stringify(state)
		);
		return getSafeStorageMode() === 'local';
	} catch {
		return false;
	}
}

function setUsageModules(
	modules: Partial<Record<TLoginGateModuleKey, ILoginGateModuleUsage>>
) {
	const currentModules = loginGateUsageStore.persistence.modules.get();
	const currentKeys = Object.keys(currentModules);
	const nextKeys = Object.keys(modules);
	const isUnchanged =
		currentKeys.length === nextKeys.length &&
		nextKeys.every((key) => {
			const currentValue = currentModules[key as TLoginGateModuleKey];
			const nextValue = modules[key as TLoginGateModuleKey];
			if (currentValue === undefined || nextValue === undefined) {
				return false;
			}
			return (
				currentValue.revision === nextValue.revision &&
				currentValue.eventTimestamps.length ===
					nextValue.eventTimestamps.length &&
				currentValue.eventTimestamps.every(
					(timestamp, index) =>
						timestamp === nextValue.eventTimestamps[index]
				)
			);
		});
	if (isUnchanged) {
		return;
	}
	loginGateUsageStore.persistence.modules.set(modules);
}

function createFullResult(
	isReevaluable: boolean,
	canSuppress = true
): ILoginGateAccessResult {
	return { canSuppress, isReevaluable, mode: 'full', nextRecoveryAt: null };
}

function resolveGlobalBypass() {
	if (!PUBLIC_RUNTIME_CONFIG.isAccountFeatureClientEnabled) {
		return { isBypass: true, isReevaluable: false };
	}
	const account = accountGate.getSnapshot();
	if (!account.isBootstrapComplete) {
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

function evaluateInTransaction({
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
		return createFullResult(true);
	}
	const persistedResult = readPersistedState();
	if (
		persistedResult === null ||
		persistedResult.invalidModules.has(moduleKey)
	) {
		return createFullResult(false);
	}
	const { state: persisted } = persistedResult;

	const usage = persisted.modules[moduleKey];
	const nextRevision = currentPolicy.module.revision;
	const isRevisionCurrent = usage?.revision === nextRevision;
	const eventTimestamps = isRevisionCurrent ? [...usage.eventTimestamps] : [];

	if (!currentPolicy.policy.enabled || !currentPolicy.module.enabled) {
		if (!isRevisionCurrent) {
			persisted.modules[moduleKey] = {
				eventTimestamps,
				revision: nextRevision,
			};
			if (!writePersistedState(persisted)) {
				return createFullResult(false);
			}
			setUsageModules(persisted.modules);
		}
		return createFullResult(true);
	}

	const evaluation = evaluateLoginGateWindow({
		eventTimestamps,
		limitCount: currentPolicy.module.limit_count,
		now,
		shouldCount,
		windowSeconds: currentPolicy.module.window_seconds,
	});
	persisted.modules[moduleKey] = {
		eventTimestamps: evaluation.eventTimestamps,
		revision: nextRevision,
	};
	if (!writePersistedState(persisted)) {
		return createFullResult(false);
	}
	setUsageModules(persisted.modules);

	return {
		canSuppress: !currentPolicy.module.force_login,
		isReevaluable: true,
		mode: evaluation.mode,
		nextRecoveryAt: evaluation.nextRecoveryAt,
	};
}

export async function evaluateLoginGateAccess({
	moduleKey,
	shouldCount,
}: {
	moduleKey: TLoginGateModuleKey;
	shouldCount: boolean;
}): Promise<ILoginGateAccessResult> {
	const initialBypass = resolveGlobalBypass();
	if (initialBypass.isBypass) {
		return createFullResult(initialBypass.isReevaluable);
	}
	const initialPolicy = readCurrentPolicy(moduleKey);
	if (initialPolicy === null) {
		return createFullResult(true);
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

	let result: ILoginGateAccessResult | null;
	try {
		result = await withCrossTabLock(
			LOGIN_GATE_LOCK_NAME,
			() => {
				const latestBypass = resolveGlobalBypass();
				if (latestBypass.isBypass) {
					return createFullResult(latestBypass.isReevaluable);
				}
				const currentPolicy = readCurrentPolicy(moduleKey);
				if (currentPolicy === null) {
					return createFullResult(true);
				}
				const latestSession = getLoginGateSessionSnapshot();
				const shouldIgnoreLatestSessionSuppression =
					currentPolicy.policy.enabled &&
					currentPolicy.module.enabled &&
					currentPolicy.module.force_login;
				if (
					!shouldIgnoreLatestSessionSuppression &&
					(!latestSession.isAvailable ||
						latestSession.isLoginPromptSuppressed)
				) {
					return createFullResult(false);
				}
				return evaluateInTransaction({
					moduleKey,
					now: Date.now(),
					shouldCount,
				});
			},
			{ fallbackTtl: LOGIN_GATE_LOCK_TTL_MS }
		);
	} catch (error) {
		console.warn('Login gate transaction failed.', {
			errorCode: getLogSafeErrorCode(error),
		});
		return createFullResult(false);
	}

	return result ?? createFullResult(false);
}

export async function suppressLoginGatePrompt() {
	if (!getLoginGateSessionSnapshot().isAvailable) {
		return false;
	}
	let result: boolean | null;
	try {
		result = await withCrossTabLock(
			LOGIN_GATE_LOCK_NAME,
			() => writeLoginGatePromptSuppression(),
			{ fallbackTtl: LOGIN_GATE_LOCK_TTL_MS }
		);
	} catch (error) {
		console.warn('Login gate suppression transaction failed.', {
			errorCode: getLogSafeErrorCode(error),
		});
		return false;
	}
	return result === true;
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
