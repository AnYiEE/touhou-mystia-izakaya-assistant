import { type NextRequest } from 'next/server';

import type {
	IAdminEmailVerificationListData,
	IAdminEmailVerificationRecord,
	IAdminEmailVerificationSendRecord,
	TAdminEmailVerificationStatus,
} from '@/features/account/contracts';
import { listBlockedEmailDomains } from '@/features/account/emailVerification/server/domainBlocklist';
import { createAccountEmailVerificationState } from '@/features/account/emailVerification/server/presentation';
import {
	getEmailVerificationAdminMetrics,
	getEmailVerificationPolicyInTransaction,
	getLatestUserEmailVerificationSendForUserInTransaction,
	listEmailVerificationSendsForUserInTransaction,
	listLatestEmailVerificationSendMapsForUsersInTransaction,
	recoverStaleEmailVerificationSends,
	setEmailVerificationEnabled,
} from '@/features/account/emailVerification/server/repository';
import { getEmailVerificationDependencies } from '@/features/account/emailVerification/server/runtime';
import {
	revokeEmailVerificationAsAdmin,
	sendEmailVerification,
	setAdminEmailVerificationBypass as setAdminEmailVerificationBypassInService,
	verifyPendingEmailAsAdmin,
} from '@/features/account/emailVerification/server/service';
import {
	ACCOUNT_AUDIT_ACTION_MAP,
	createAccountAdminAuditLogInput,
	writeAccountAuditLogInTransaction,
} from '@/features/account/server/audit/service';
import { getAccountDatabase } from '@/features/account/server/persistence/database';
import { listUsers } from '@/features/account/server/persistence/repositories/users';
import { createAccountUserProfile } from '@/features/account/server/presentation/user';

import type {
	TEmailVerificationSend,
	TUser,
} from '@/infrastructure/database/schema';

import { type TLocale } from '@/shared/i18n/locale';

export interface IAdminEmailVerificationListOptions {
	page: number;
	pageSize: number;
	query?: string;
	sendStatus?: 'failed' | 'succeeded';
	verificationStatus?: TAdminEmailVerificationStatus;
}

function createAdminSendRecord(
	send: TEmailVerificationSend
): IAdminEmailVerificationSendRecord {
	return {
		completed_at: send.completed_at,
		email: send.email,
		error_code: send.error_code,
		id: send.id,
		locale: send.locale,
		provider: send.provider,
		provider_event_id: send.provider_event_id,
		purpose: send.purpose,
		request_id: send.request_id,
		requested_at: send.requested_at,
		source: send.source,
		status: send.status,
	};
}

export async function listAdminEmailVerifications({
	page,
	pageSize,
	query,
	sendStatus,
	verificationStatus,
}: IAdminEmailVerificationListOptions): Promise<IAdminEmailVerificationListData> {
	const db = await getAccountDatabase();
	const now = Date.now();
	await recoverStaleEmailVerificationSends(db, now);
	const [
		{ totalCount, users },
		metrics,
		policy,
		mailConfiguration,
		blockedDomains,
	] = await Promise.all([
		listUsers({
			excludeDeleted: true,
			limit: pageSize,
			offset: (page - 1) * pageSize,
			...(query === undefined ? {} : { query }),
			...(sendStatus === undefined ? {} : { sendStatus }),
			...(verificationStatus === undefined ? {} : { verificationStatus }),
		}),
		getEmailVerificationAdminMetrics(),
		getEmailVerificationPolicyInTransaction(db),
		getEmailVerificationDependencies().mailAdapter.checkConfiguration(),
		listBlockedEmailDomains(db),
	]);
	const { latestByUser, latestUserByUser } =
		await listLatestEmailVerificationSendMapsForUsersInTransaction(
			db,
			users.map((user) => user.id)
		);
	const records = users.map((user) => {
		const latestSend = latestByUser.get(user.id) ?? null;
		const latestUserSend = latestUserByUser.get(user.id) ?? null;
		const emailVerification = createAccountEmailVerificationState({
			cooldownSend: latestUserSend,
			now,
			policy,
			recentSend: latestSend,
			user,
		});

		return {
			email_verification: emailVerification,
			latest_send:
				latestSend === null ? null : createAdminSendRecord(latestSend),
			user: createAccountUserProfile(user),
		} satisfies IAdminEmailVerificationRecord;
	});

	return {
		blocked_domains: blockedDomains,
		enabled: policy.enabled === 1,
		mail_configuration_ready: mailConfiguration.status === 'ready',
		metrics: {
			admin_bypass_count: metrics.adminBypassCount,
			failed_send_count: metrics.failedSendCount,
			pending_count: metrics.pendingCount,
			unverified_count: metrics.unverifiedCount,
			verified_count: metrics.verifiedCount,
		},
		page,
		page_size: pageSize,
		records,
		total_count: totalCount,
		total_pages: Math.ceil(totalCount / pageSize),
	};
}

export async function getAdminUserEmailVerificationDetail(user: TUser) {
	const db = await getAccountDatabase();
	const now = Date.now();
	await recoverStaleEmailVerificationSends(db, now);
	const [sends, latestUserSend, policy] = await Promise.all([
		listEmailVerificationSendsForUserInTransaction(db, user.id, 20),
		getLatestUserEmailVerificationSendForUserInTransaction(db, user.id),
		getEmailVerificationPolicyInTransaction(db),
	]);
	const latestSend = sends[0] ?? null;

	return {
		sends: sends.map(createAdminSendRecord),
		state: createAccountEmailVerificationState({
			cooldownSend: latestUserSend,
			now,
			policy,
			recentSend: latestSend,
			user,
		}),
	};
}

export async function resendAdminEmailVerification({
	adminId,
	locale,
	request,
	userId,
}: {
	adminId: string;
	locale: TLocale;
	request: NextRequest;
	userId: string;
}) {
	const db = await getAccountDatabase();
	const user = await db
		.selectFrom('users')
		.selectAll()
		.where('id', '=', userId)
		.executeTakeFirst();
	if (user === undefined) {
		return { status: 'not-found' as const };
	}
	const email = user.email_pending;
	if (email === null) {
		return { status: 'missing-pending' as const };
	}

	const result = await sendEmailVerification({
		adminId,
		email,
		locale,
		request,
		source: 'admin',
		userId,
	});

	return result.status === 'ok'
		? { result, status: 'ok' as const }
		: { result, status: 'error' as const };
}

export async function setAdminEmailVerificationEnabled({
	adminId,
	enabled,
	request,
}: {
	adminId: string;
	enabled: boolean;
	request: NextRequest;
}) {
	if (enabled) {
		const mailConfiguration =
			await getEmailVerificationDependencies().mailAdapter.checkConfiguration();
		if (mailConfiguration.status === 'error') {
			return {
				configurationErrorCode: mailConfiguration.errorCode,
				status: 'mail-configuration-error' as const,
			};
		}
	}
	const policy = await setEmailVerificationEnabled({
		adminId,
		enabled,
		now: Date.now(),
		writeAuditLog: (trx, _policy, now) =>
			writeAccountAuditLogInTransaction(
				trx,
				createAccountAdminAuditLogInput({
					action: ACCOUNT_AUDIT_ACTION_MAP.adminEmailVerificationEnabled,
					adminId,
					metadata: { enabled },
					request,
					targetId: null,
					targetType: 'email_verification_policy',
				}),
				now
			),
	});

	return { policy, status: 'ok' as const };
}

export async function validateAdminPendingEmail({
	adminId,
	request,
	userId,
}: {
	adminId: string;
	request: NextRequest;
	userId: string;
}) {
	return verifyPendingEmailAsAdmin({ adminId, request, userId });
}

export async function revokeAdminEmailVerification({
	adminId,
	request,
	userId,
}: {
	adminId: string;
	request: NextRequest;
	userId: string;
}) {
	return revokeEmailVerificationAsAdmin({ adminId, request, userId });
}

export async function setAdminEmailVerificationBypass({
	adminId,
	enabled,
	request,
	userId,
}: {
	adminId: string;
	enabled: boolean;
	request: NextRequest;
	userId: string;
}) {
	return setAdminEmailVerificationBypassInService({
		adminId,
		enabled,
		request,
		userId,
	});
}
