import { type Transaction } from 'kysely';
import { type NextRequest } from 'next/server';

import { createAccountHmac } from '@/features/account/server/auth/crypto';

import type { TDatabase, TUser } from '@/infrastructure/database/schema';
import { getRequestAuditContext } from '@/infrastructure/http/server/requestContext';
import { getLogSafeErrorCode } from '@/infrastructure/logging/errorCode';

import type { IAuditLogWriteInput } from './contracts';
import {
	cleanupAuditLogs,
	writeAuditLog,
	writeAuditLogInTransaction,
} from './repository';

export const ACCOUNT_AUDIT_SCOPE = 'account';
export const ACCOUNT_AUDIT_LOG_RETENTION_MS = 365 * 24 * 60 * 60 * 1000;
export const ACCOUNT_AUDIT_LOG_MAX_ROWS = 100_000;
const ACCOUNT_AUDIT_LOG_CLEANUP_INTERVAL_MS = 60 * 60 * 1000;

let lastAccountAuditLogCleanupAt = 0;

export const ACCOUNT_AUDIT_ACTION_MAP = {
	accountDataCleared: 'user-clear-account-data',
	accountDataImported: 'user-import-account-data',
	accountDeleted: 'user-delete-account',
	accountSyncRebuilt: 'account-sync-rebuilt',
	adminClearUserData: 'admin-clear-user-data',
	adminDeleteUserSessions: 'admin-delete-user-sessions',
	adminDisableUser: 'admin-disable-user',
	adminEmailVerificationBypass: 'admin-email-verification-bypass',
	adminEmailVerificationDomainReset: 'admin-email-verification-domain-reset',
	adminEmailVerificationDomainUpdated:
		'admin-email-verification-domain-updated',
	adminEmailVerificationEnabled: 'admin-email-verification-enabled',
	adminEmailVerificationResend: 'admin-email-verification-resend',
	adminEmailVerificationRevoke: 'admin-email-verification-revoke',
	adminEmailVerificationRevokeEmail: 'admin-email-verification-revoke-email',
	adminEmailVerificationValidate: 'admin-email-verification-validate',
	adminEnableUser: 'admin-enable-user',
	adminFeatureGroupCreated: 'admin-feature-group-created',
	adminFeatureGroupDeleted: 'admin-feature-group-deleted',
	adminFeatureGroupUpdated: 'admin-feature-group-updated',
	adminFeaturePolicyUpdated: 'admin-feature-policy-updated',
	adminLoginGateReset: 'admin-login-gate-reset',
	adminLoginGateUpdated: 'admin-login-gate-updated',
	adminResetPassword: 'admin-reset-user-password',
	adminRestoreUser: 'admin-restore-user',
	adminUserFeatureAccessUpdated: 'admin-user-feature-access-updated',
	authorizeOAuthClient: 'user-authorize-oauth-client',
	emailVerificationEmailChanged: 'user-email-verification-email-changed',
	emailVerificationFailed: 'email-verification-failed',
	emailVerificationRemoved: 'user-email-verification-removed',
	emailVerificationSendFailed: 'email-verification-send-failed',
	emailVerificationSent: 'email-verification-sent',
	emailVerificationSucceeded: 'email-verification-succeeded',
	loginFailed: 'user-login-failed',
	loginSucceeded: 'user-login-succeeded',
	logout: 'user-logout-session',
	logoutAll: 'user-logout-all-sessions',
	nicknameChanged: 'user-change-nickname',
	oauthGrantRevoked: 'user-revoke-oauth-grant',
	passkeyAccountRegistered: 'user-register-account-with-passkey',
	passkeyDeleted: 'user-delete-passkey',
	passkeyRegistered: 'user-register-passkey',
	passwordChanged: 'user-change-password',
	passwordInitialized: 'user-set-initial-password',
	passwordResetFailed: 'user-password-reset-failed',
	passwordResetSendFailed: 'user-password-reset-send-failed',
	passwordResetSent: 'user-password-reset-sent',
	passwordResetSucceeded: 'user-password-reset-succeeded',
	registered: 'user-register-account',
	sessionRevoked: 'user-revoke-session',
	usernameChanged: 'user-change-username',
} as const;

export type TAccountAuditAction =
	(typeof ACCOUNT_AUDIT_ACTION_MAP)[keyof typeof ACCOUNT_AUDIT_ACTION_MAP];

export function createAccountAuditValueDigest(value: string) {
	return `hmac-sha256:${createAccountHmac('audit-value:v1', value).slice(
		0,
		32
	)}`;
}

function createAccountAuditLogInput({
	action,
	actorId,
	actorType,
	metadata,
	request,
	targetId,
	targetType,
}: {
	action: TAccountAuditAction;
	actorId: string | null;
	actorType: IAuditLogWriteInput['actorType'];
	metadata: Record<string, unknown> | undefined;
	request: NextRequest;
	targetId: string | null;
	targetType: string;
}): IAuditLogWriteInput {
	const input: IAuditLogWriteInput = {
		...getRequestAuditContext(request),
		action,
		actorId,
		actorType,
		scope: ACCOUNT_AUDIT_SCOPE,
		targetId,
		targetType,
	};

	if (metadata !== undefined) {
		input.metadata = metadata;
	}

	return input;
}

export function createAccountUserAuditLogInput({
	action,
	metadata,
	request,
	userId,
}: {
	action: TAccountAuditAction;
	metadata?: Record<string, unknown>;
	request: NextRequest;
	userId: TUser['id'];
}): IAuditLogWriteInput {
	return createAccountAuditLogInput({
		action,
		actorId: userId,
		actorType: 'user',
		metadata,
		request,
		targetId: userId,
		targetType: 'user',
	});
}

export function createAccountSystemAuditLogInput({
	action,
	metadata,
	request,
	targetId,
	targetType = 'user',
}: {
	action: TAccountAuditAction;
	metadata?: Record<string, unknown>;
	request: NextRequest;
	targetId: string | null;
	targetType?: string;
}): IAuditLogWriteInput {
	return createAccountAuditLogInput({
		action,
		actorId: null,
		actorType: 'system',
		metadata,
		request,
		targetId,
		targetType,
	});
}

export function createAccountAdminAuditLogInput({
	action,
	adminId,
	metadata,
	request,
	targetId,
	targetType,
}: {
	action: TAccountAuditAction;
	adminId: string | null;
	metadata?: Record<string, unknown>;
	request: NextRequest;
	targetId: string | null;
	targetType: string;
}): IAuditLogWriteInput {
	return createAccountAuditLogInput({
		action,
		actorId: adminId,
		actorType: 'admin',
		metadata,
		request,
		targetId,
		targetType,
	});
}

export async function cleanupAccountAuditLogsBestEffort(now = Date.now()) {
	if (
		now - lastAccountAuditLogCleanupAt <
		ACCOUNT_AUDIT_LOG_CLEANUP_INTERVAL_MS
	) {
		return;
	}

	lastAccountAuditLogCleanupAt = now;
	try {
		await cleanupAuditLogs({
			before: now - ACCOUNT_AUDIT_LOG_RETENTION_MS,
			maxRows: ACCOUNT_AUDIT_LOG_MAX_ROWS,
			scope: ACCOUNT_AUDIT_SCOPE,
		});
	} catch (error) {
		console.warn('Failed to clean up account audit logs.', {
			errorCode: getLogSafeErrorCode(error),
		});
	}
}

export async function writeAccountAuditLog(input: IAuditLogWriteInput) {
	await writeAuditLog(input);
	void cleanupAccountAuditLogsBestEffort();
}

export async function writeAccountAuditLogInTransaction(
	trx: Transaction<TDatabase>,
	input: IAuditLogWriteInput,
	now = Date.now()
) {
	await writeAuditLogInTransaction(trx, input, now);
}

export async function writeAccountAuditLogBestEffort(
	input: IAuditLogWriteInput
) {
	try {
		await writeAccountAuditLog(input);
	} catch (error) {
		console.warn('Failed to write account audit log.', {
			action: input.action,
			errorCode: getLogSafeErrorCode(error),
			targetType: input.targetType,
		});
	}
}
