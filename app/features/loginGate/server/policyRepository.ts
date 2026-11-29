import { type Kysely } from 'kysely';

import type {
	ILoginGateModulePublicPolicy,
	ILoginGatePublicPolicy,
	TLoginGateModuleKey,
} from '@/domain/loginGate/contracts';
import {
	LOGIN_GATE_DEFAULT_WINDOW_SECONDS,
	LOGIN_GATE_MODULE_KEYS,
} from '@/domain/loginGate/registry';

import type {
	TDatabase,
	TLoginGateModule,
	TLoginGateSetting,
} from '@/infrastructure/database/schema';
import { TABLE_NAME_MAP } from '@/infrastructure/database/tableNames';

export interface ILoginGatePolicySnapshot {
	modules: Map<TLoginGateModuleKey, TLoginGateModule>;
	setting: TLoginGateSetting | null;
}

export async function readLoginGatePolicySnapshot(
	database: Kysely<TDatabase>
): Promise<ILoginGatePolicySnapshot> {
	const [setting, modules] = await Promise.all([
		database
			.selectFrom(TABLE_NAME_MAP.loginGateSetting)
			.selectAll()
			.where('key', '=', 'default')
			.executeTakeFirst(),
		database
			.selectFrom(TABLE_NAME_MAP.loginGateModule)
			.selectAll()
			.where('gate_key', 'in', [...LOGIN_GATE_MODULE_KEYS])
			.execute(),
	]);

	return {
		modules: new Map(modules.map((module) => [module.gate_key, module])),
		setting: setting ?? null,
	};
}

function toPublicModulePolicy(
	module: TLoginGateModule | undefined,
	isGlobalForceLogin: boolean
): ILoginGateModulePublicPolicy {
	return {
		enabled: module?.enabled === 1,
		force_login: isGlobalForceLogin || module?.force_login === 1,
		limit_count: module?.limit_count ?? 0,
		revision: module?.revision ?? 0,
		window_seconds:
			module?.window_seconds ?? LOGIN_GATE_DEFAULT_WINDOW_SECONDS,
	};
}

export function toLoginGatePublicPolicy(
	snapshot: ILoginGatePolicySnapshot
): ILoginGatePublicPolicy {
	const modules = {} as Record<
		TLoginGateModuleKey,
		ILoginGateModulePublicPolicy
	>;
	for (const key of LOGIN_GATE_MODULE_KEYS) {
		modules[key] = toPublicModulePolicy(
			snapshot.modules.get(key),
			snapshot.setting?.force_login === 1
		);
	}

	return { enabled: snapshot.setting?.enabled === 1, modules };
}
