import {
	LOGIN_GATE_DEFAULT_WINDOW_SECONDS,
	LOGIN_GATE_MODULE_DEFINITIONS,
	LOGIN_GATE_MODULE_KEYS,
	checkLoginGateLimitCount,
	checkLoginGateModuleKey,
	checkLoginGateWindowSeconds,
} from '@/domain/loginGate/registry';

import type {
	IAdminLoginGateData,
	IAdminLoginGatePatchBody,
	IAdminLoginGateResetBody,
	TLoginGateModuleKey,
} from '@/features/loginGate/contracts';
import { type ILoginGatePolicySnapshot } from '@/features/loginGate/server/policyRepository';

import { isObjectTagRecord } from '@/shared/utilities/objects/isObjectTagRecord';

function checkUniqueGateKeys(values: ReadonlyArray<TLoginGateModuleKey>) {
	return new Set(values).size === values.length;
}

export function validateLoginGatePatchBody(
	value: unknown
): value is IAdminLoginGatePatchBody {
	if (
		!isObjectTagRecord(value) ||
		typeof value['enabled'] !== 'boolean' ||
		typeof value['force_login'] !== 'boolean' ||
		!Array.isArray(value['modules'])
	) {
		return false;
	}
	const { modules } = value;
	if (!modules.every((module) => isObjectTagRecord(module))) {
		return false;
	}
	const gateKeys = modules.map((module) => module['gate_key']);
	return (
		modules.length === LOGIN_GATE_MODULE_KEYS.length &&
		checkUniqueGateKeys(gateKeys as TLoginGateModuleKey[]) &&
		modules.every(
			(module) =>
				checkLoginGateModuleKey(module['gate_key']) &&
				typeof module['enabled'] === 'boolean' &&
				typeof module['force_login'] === 'boolean' &&
				checkLoginGateLimitCount(module['limit_count']) &&
				checkLoginGateWindowSeconds(module['window_seconds'])
		) &&
		LOGIN_GATE_MODULE_KEYS.every((key) => gateKeys.includes(key))
	);
}

export function validateLoginGateResetBody(
	value: unknown
): value is IAdminLoginGateResetBody {
	if (!isObjectTagRecord(value)) {
		return false;
	}
	const gateKeys = value['gate_keys'];
	if (gateKeys === undefined) {
		return true;
	}
	return (
		Array.isArray(gateKeys) &&
		gateKeys.length > 0 &&
		gateKeys.every(checkLoginGateModuleKey) &&
		checkUniqueGateKeys(gateKeys)
	);
}

export function getLoginGateAdminDataFromSnapshot(
	snapshot: ILoginGatePolicySnapshot
): IAdminLoginGateData {
	return {
		enabled: snapshot.setting?.enabled === 1,
		force_login: snapshot.setting?.force_login === 1,
		modules: LOGIN_GATE_MODULE_DEFINITIONS.map((definition) => {
			const moduleRecord = snapshot.modules.get(definition.key);
			return {
				enabled: moduleRecord?.enabled === 1,
				force_login: moduleRecord?.force_login === 1,
				gate_key: definition.key,
				label: definition.label,
				limit_count: moduleRecord?.limit_count ?? 0,
				revision: moduleRecord?.revision ?? 0,
				updated_at: moduleRecord?.updated_at ?? null,
				updated_by_admin: moduleRecord?.updated_by_admin ?? null,
				window_seconds:
					moduleRecord?.window_seconds ??
					LOGIN_GATE_DEFAULT_WINDOW_SECONDS,
			};
		}),
		updated_at: snapshot.setting?.updated_at ?? null,
		updated_by_admin: snapshot.setting?.updated_by_admin ?? null,
	};
}
