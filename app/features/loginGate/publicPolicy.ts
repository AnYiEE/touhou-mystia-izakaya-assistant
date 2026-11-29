import type {
	ILoginGateModulePublicPolicy,
	ILoginGatePublicPolicy,
	TLoginGateModuleKey,
} from '@/domain/loginGate/contracts';
import {
	LOGIN_GATE_MODULE_KEYS,
	checkLoginGateLimitCount,
	checkLoginGateWindowSeconds,
} from '@/domain/loginGate/registry';

import { isObjectTagRecord } from '@/shared/utilities/objects/isObjectTagRecord';

function checkRevision(value: unknown): value is number {
	return (
		typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
	);
}

function readModulePolicy(value: unknown): ILoginGateModulePublicPolicy | null {
	if (!isObjectTagRecord(value)) {
		return null;
	}
	const { enabled, force_login, limit_count, revision, window_seconds } =
		value;
	if (
		typeof enabled !== 'boolean' ||
		typeof force_login !== 'boolean' ||
		!checkLoginGateLimitCount(limit_count) ||
		!checkRevision(revision) ||
		!checkLoginGateWindowSeconds(window_seconds)
	) {
		return null;
	}

	return { enabled, force_login, limit_count, revision, window_seconds };
}

export function normalizeLoginGatePublicPolicy(
	value: unknown
): ILoginGatePublicPolicy | null {
	if (!isObjectTagRecord(value) || typeof value['enabled'] !== 'boolean') {
		return null;
	}
	const modulesValue = value['modules'];
	if (!isObjectTagRecord(modulesValue)) {
		return null;
	}
	const moduleKeys = Object.keys(modulesValue);
	if (
		moduleKeys.length !== LOGIN_GATE_MODULE_KEYS.length ||
		moduleKeys.some(
			(key) =>
				!LOGIN_GATE_MODULE_KEYS.includes(key as TLoginGateModuleKey)
		)
	) {
		return null;
	}

	const modules = {} as Record<
		TLoginGateModuleKey,
		ILoginGateModulePublicPolicy
	>;
	for (const key of LOGIN_GATE_MODULE_KEYS) {
		const modulePolicy = readModulePolicy(modulesValue[key]);
		if (modulePolicy === null) {
			return null;
		}
		modules[key] = modulePolicy;
	}

	return { enabled: value['enabled'], modules };
}
