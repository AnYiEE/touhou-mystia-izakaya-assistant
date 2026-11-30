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
import { getOverlayCoordinatorSnapshot } from '@/features/overlays/client/store';

import { createStoreSyncMiddleware } from '@/infrastructure/browser/crossTab/createStoreSyncMiddleware';
import { createPersistMiddleware } from '@/infrastructure/browser/storage/createPersistMiddleware';
import { getSafeStorageMode } from '@/infrastructure/browser/storage/safeStorage';
import { PUBLIC_RUNTIME_CONFIG } from '@/infrastructure/environment/publicRuntimeConfig';

import { isObjectTagRecord } from '@/shared/utilities/objects/isObjectTagRecord';

import { getLoginGatePolicySnapshot } from './loginGatePolicyStore';
import {
	type ILoginGateUsageEvent,
	type TLoginGateAccessMode,
	compareLoginGateUsageEvents,
	evaluateLoginGateWindow,
} from './loginGateWindow';

const LOGIN_GATE_USAGE_STORAGE_KEY = 'login-gate-usage';
const LOGIN_GATE_USAGE_STORAGE_VERSION = 1;
const MAX_LOGIN_GATE_EVENT_ID_LENGTH = 128;
const MAX_TIMER_DELAY_MS = 2_147_483_647;

export interface ILoginGateModuleUsage {
	events: ILoginGateUsageEvent[];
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

export type { TLoginGateAccessMode } from './loginGateWindow';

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

function normalizeEvents(value: unknown): ILoginGateUsageEvent[] | null {
	if (!Array.isArray(value) || value.length > LOGIN_GATE_LIMIT_MAX) {
		return null;
	}
	const events: ILoginGateUsageEvent[] = [];
	const eventIds = new Set<string>();
	for (const event of value) {
		if (
			!isObjectTagRecord(event) ||
			typeof event['id'] !== 'string' ||
			event['id'].length === 0 ||
			event['id'].length > MAX_LOGIN_GATE_EVENT_ID_LENGTH ||
			eventIds.has(event['id']) ||
			typeof event['timestamp'] !== 'number' ||
			!Number.isSafeInteger(event['timestamp']) ||
			event['timestamp'] < 0
		) {
			return null;
		}
		eventIds.add(event['id']);
		events.push({ id: event['id'], timestamp: event['timestamp'] });
	}
	return events.sort(compareLoginGateUsageEvents);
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
		const { events: eventsValue, revision } = moduleValue;
		const events = normalizeEvents(eventsValue);
		if (
			typeof revision !== 'number' ||
			!Number.isSafeInteger(revision) ||
			revision < 0 ||
			events === null
		) {
			invalidModules.add(key);
			continue;
		}
		modules[key] = { events, revision };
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

function mergeEvents(
	left: ReadonlyArray<ILoginGateUsageEvent>,
	right: ReadonlyArray<ILoginGateUsageEvent>
) {
	const eventsById = new Map<string, ILoginGateUsageEvent>();
	for (const event of [...left, ...right]) {
		const current = eventsById.get(event.id);
		if (current === undefined || event.timestamp < current.timestamp) {
			eventsById.set(event.id, event);
		}
	}
	const events = [...eventsById.values()].sort(compareLoginGateUsageEvents);
	return events.length <= LOGIN_GATE_LIMIT_MAX
		? events
		: events.slice(-LOGIN_GATE_LIMIT_MAX);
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
		left.events.length === right.events.length &&
		left.events.every((event, index) => {
			const rightEvent = right.events[index];
			return (
				rightEvent?.id === event.id &&
				event.timestamp === rightEvent.timestamp
			);
		})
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
						events: mergeEvents(
							currentUsage.events,
							incomingUsage.events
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

// @davstack/store creates its backing store lazily. Touch a state path so
// persistence hydration starts before the first access gate is evaluated.
loginGateUsageStore.persistence.modules.get();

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
	const events = isRevisionCurrent ? [...usage.events] : [];

	if (!currentPolicy.policy.enabled || !currentPolicy.module.enabled) {
		if (!isRevisionCurrent) {
			setUsageModules({
				...persisted,
				[moduleKey]: { events, revision: nextRevision },
			});
			if (getSafeStorageMode() !== 'local') {
				return createFullResult(false);
			}
		}
		return createFullResult(true, true, true);
	}

	const evaluation = evaluateLoginGateWindow({
		events,
		limitCount: currentPolicy.module.limit_count,
		now,
		shouldCount,
		windowSeconds: currentPolicy.module.window_seconds,
	});
	setUsageModules({
		...persisted,
		[moduleKey]: { events: evaluation.events, revision: nextRevision },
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
