import { type Kysely } from 'kysely';
import { type NextRequest } from 'next/server';

import {
	LOGIN_GATE_DEFAULT_WINDOW_SECONDS,
	LOGIN_GATE_MODULE_KEYS,
} from '@/domain/loginGate/registry';

import {
	ACCOUNT_AUDIT_ACTION_MAP,
	createAccountAdminAuditLogInput,
	writeAccountAuditLogInTransaction,
} from '@/features/account/server/audit/service';
import { getAccountDatabase } from '@/features/account/server/persistence/database';
import type {
	IAdminLoginGateData,
	IAdminLoginGatePatchBody,
	IAdminLoginGateResetBody,
	TLoginGateModuleKey,
} from '@/features/loginGate/contracts';
import {
	readLoginGatePolicySnapshot,
	toLoginGatePublicPolicy,
} from '@/features/loginGate/server/policyRepository';
import {
	getLoginGateAdminDataFromSnapshot,
	validateLoginGatePatchBody,
	validateLoginGateResetBody,
} from '@/features/loginGate/server/validation';

import { getApplicationDatabase } from '@/infrastructure/database/applicationDatabase';
import type { TDatabase } from '@/infrastructure/database/schema';
import { TABLE_NAME_MAP } from '@/infrastructure/database/tableNames';

export type TLoginGateAdminError = 'login-gate-invalid';

export type TLoginGateAdminResult<TData> =
	| { data: TData; status: 'ok' }
	| { error: TLoginGateAdminError; status: 'error' };

function createLoginGateModuleAuditSummary(
	moduleRecord: IAdminLoginGateData['modules'][number] | undefined
) {
	if (moduleRecord === undefined) {
		return 'missing';
	}
	return [
		`enabled=${Number(moduleRecord.enabled)}`,
		`force_login=${Number(moduleRecord.force_login)}`,
		`limit_count=${moduleRecord.limit_count}`,
		`window_seconds=${moduleRecord.window_seconds}`,
		`revision=${moduleRecord.revision}`,
	].join(';');
}

function createLoginGateUpdateAuditMetadata(
	previous: IAdminLoginGateData,
	next: IAdminLoginGateData
) {
	const previousModules = new Map(
		previous.modules.map((moduleRecord) => [
			moduleRecord.gate_key,
			moduleRecord,
		])
	);
	const metadata: Record<string, boolean | string> = {
		next_enabled: next.enabled,
		next_force_login: next.force_login,
		previous_enabled: previous.enabled,
		previous_force_login: previous.force_login,
	};
	for (const moduleRecord of next.modules) {
		const { gate_key: gateKey } = moduleRecord;
		metadata[`next_module_${gateKey}`] =
			createLoginGateModuleAuditSummary(moduleRecord);
		metadata[`previous_module_${gateKey}`] =
			createLoginGateModuleAuditSummary(previousModules.get(gateKey));
	}
	return metadata;
}

function createLoginGateResetAuditMetadata(
	gateKeys: ReadonlyArray<TLoginGateModuleKey>,
	data: IAdminLoginGateData
) {
	const modules = new Map(
		data.modules.map((moduleRecord) => [
			moduleRecord.gate_key,
			moduleRecord,
		])
	);
	const metadata: Record<string, number | string> = {
		gate_keys: gateKeys.join(','),
	};
	for (const gateKey of gateKeys) {
		metadata[`next_revision_${gateKey}`] =
			modules.get(gateKey)?.revision ?? 0;
	}
	return metadata;
}

export async function readLoginGatePublicPolicy() {
	const database = await getApplicationDatabase();
	return database
		.transaction()
		.execute(async (transaction) =>
			toLoginGatePublicPolicy(
				await readLoginGatePolicySnapshot(transaction)
			)
		);
}

export async function getAdminLoginGate(): Promise<IAdminLoginGateData> {
	const database = await getAccountDatabase();
	return database
		.transaction()
		.execute(async (transaction) =>
			getLoginGateAdminDataFromSnapshot(
				await readLoginGatePolicySnapshot(transaction)
			)
		);
}

export async function updateAdminLoginGateInDatabase({
	adminId,
	body,
	database,
	request,
}: {
	adminId: string;
	body: IAdminLoginGatePatchBody;
	database: Kysely<TDatabase>;
	request: NextRequest;
}): Promise<TLoginGateAdminResult<IAdminLoginGateData>> {
	if (!validateLoginGatePatchBody(body)) {
		return { error: 'login-gate-invalid', status: 'error' };
	}

	const result = await database.transaction().execute(async (transaction) => {
		const before = await readLoginGatePolicySnapshot(transaction);
		const now = Date.now();

		await transaction
			.insertInto(TABLE_NAME_MAP.loginGateSetting)
			.values({
				enabled: body.enabled ? 1 : 0,
				force_login: body.force_login ? 1 : 0,
				key: 'default',
				updated_at: now,
				updated_by_admin: adminId,
			})
			.onConflict((conflict) =>
				conflict
					.column('key')
					.doUpdateSet({
						enabled: body.enabled ? 1 : 0,
						force_login: body.force_login ? 1 : 0,
						updated_at: now,
						updated_by_admin: adminId,
					})
			)
			.execute();

		for (const nextModule of body.modules) {
			const previous = before.modules.get(nextModule.gate_key);
			const isWindowUnchanged =
				(previous?.window_seconds ??
					LOGIN_GATE_DEFAULT_WINDOW_SECONDS) ===
				nextModule.window_seconds;
			const revision =
				(previous?.revision ?? 0) + (isWindowUnchanged ? 0 : 1);
			await transaction
				.insertInto(TABLE_NAME_MAP.loginGateModule)
				.values({
					enabled: nextModule.enabled ? 1 : 0,
					force_login: nextModule.force_login ? 1 : 0,
					gate_key: nextModule.gate_key,
					limit_count: nextModule.limit_count,
					revision,
					updated_at: now,
					updated_by_admin: adminId,
					window_seconds: nextModule.window_seconds,
				})
				.onConflict((conflict) =>
					conflict
						.column('gate_key')
						.doUpdateSet({
							enabled: nextModule.enabled ? 1 : 0,
							force_login: nextModule.force_login ? 1 : 0,
							limit_count: nextModule.limit_count,
							revision,
							updated_at: now,
							updated_by_admin: adminId,
							window_seconds: nextModule.window_seconds,
						})
				)
				.execute();
		}

		const after = await readLoginGatePolicySnapshot(transaction);
		await writeAccountAuditLogInTransaction(
			transaction,
			createAccountAdminAuditLogInput({
				action: ACCOUNT_AUDIT_ACTION_MAP.adminLoginGateUpdated,
				adminId,
				metadata: createLoginGateUpdateAuditMetadata(
					getLoginGateAdminDataFromSnapshot(before),
					getLoginGateAdminDataFromSnapshot(after)
				),
				request,
				targetId: 'default',
				targetType: 'login_gate',
			}),
			now
		);

		return getLoginGateAdminDataFromSnapshot(after);
	});

	return { data: result, status: 'ok' };
}

export async function resetAdminLoginGateInDatabase({
	adminId,
	body,
	database,
	request,
}: {
	adminId: string;
	body: IAdminLoginGateResetBody;
	database: Kysely<TDatabase>;
	request: NextRequest;
}): Promise<TLoginGateAdminResult<IAdminLoginGateData>> {
	if (!validateLoginGateResetBody(body)) {
		return { error: 'login-gate-invalid', status: 'error' };
	}
	const gateKeys: ReadonlyArray<TLoginGateModuleKey> =
		body.gate_keys ?? LOGIN_GATE_MODULE_KEYS;

	const result = await database.transaction().execute(async (transaction) => {
		const before = await readLoginGatePolicySnapshot(transaction);
		const now = Date.now();
		for (const gateKey of gateKeys) {
			const previous = before.modules.get(gateKey);
			await (previous === undefined
				? transaction
						.insertInto(TABLE_NAME_MAP.loginGateModule)
						.values({
							enabled: 0,
							force_login: 0,
							gate_key: gateKey,
							limit_count: 0,
							revision: 1,
							updated_at: now,
							updated_by_admin: adminId,
							window_seconds: LOGIN_GATE_DEFAULT_WINDOW_SECONDS,
						})
						.execute()
				: transaction
						.updateTable(TABLE_NAME_MAP.loginGateModule)
						.set({
							revision: previous.revision + 1,
							updated_at: now,
							updated_by_admin: adminId,
						})
						.where('gate_key', '=', gateKey)
						.execute());
		}

		const after = await readLoginGatePolicySnapshot(transaction);
		await writeAccountAuditLogInTransaction(
			transaction,
			createAccountAdminAuditLogInput({
				action: ACCOUNT_AUDIT_ACTION_MAP.adminLoginGateReset,
				adminId,
				metadata: createLoginGateResetAuditMetadata(
					gateKeys,
					getLoginGateAdminDataFromSnapshot(after)
				),
				request,
				targetId: 'default',
				targetType: 'login_gate',
			}),
			now
		);

		return getLoginGateAdminDataFromSnapshot(after);
	});

	return { data: result, status: 'ok' };
}

export async function updateAdminLoginGate({
	adminId,
	body,
	request,
}: {
	adminId: string;
	body: IAdminLoginGatePatchBody;
	request: NextRequest;
}): Promise<TLoginGateAdminResult<IAdminLoginGateData>> {
	const database = await getAccountDatabase();
	return updateAdminLoginGateInDatabase({ adminId, body, database, request });
}

export async function resetAdminLoginGate({
	adminId,
	body,
	request,
}: {
	adminId: string;
	body: IAdminLoginGateResetBody;
	request: NextRequest;
}): Promise<TLoginGateAdminResult<IAdminLoginGateData>> {
	const database = await getAccountDatabase();
	return resetAdminLoginGateInDatabase({ adminId, body, database, request });
}
