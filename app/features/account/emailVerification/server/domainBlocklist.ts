import { type Kysely, type Transaction, sql } from 'kysely';
import { type NextRequest } from 'next/server';

import { isValidEmailDomain } from '@/features/account/emailVerification/server/emailAddress';
import {
	CLEARED_PENDING_EMAIL,
	CLEARED_VERIFIED_EMAIL,
} from '@/features/account/emailVerification/server/emailReset';
import {
	ACCOUNT_AUDIT_ACTION_MAP,
	createAccountAdminAuditLogInput,
	writeAccountAuditLogInTransaction,
} from '@/features/account/server/audit/service';
import { getAccountDatabase } from '@/features/account/server/persistence/database';

import type { TDatabase } from '@/infrastructure/database/schema';
import { TABLE_NAME_MAP } from '@/infrastructure/database/tableNames';

const BLOCKED_DOMAIN_TABLE_NAME = TABLE_NAME_MAP.emailVerificationBlockedDomain;
const USER_TABLE_NAME = TABLE_NAME_MAP.user;

export async function listBlockedEmailDomains(db: Kysely<TDatabase>) {
	const rows = await db
		.selectFrom(BLOCKED_DOMAIN_TABLE_NAME)
		.select('domain')
		.where('blocked', '=', 1)
		.orderBy('domain')
		.execute();
	return rows.map(({ domain }) => domain);
}

export async function getEmailDomainPolicy(
	db: Kysely<TDatabase>,
	domain: string
) {
	const row = await db
		.selectFrom(BLOCKED_DOMAIN_TABLE_NAME)
		.select(['blocked', 'revision'])
		.where('domain', '=', domain)
		.executeTakeFirst();
	return { blocked: row?.blocked === 1, revision: row?.revision ?? 0 };
}

export async function isEmailDomainBlocked(
	db: Kysely<TDatabase>,
	domain: string
) {
	const policy = await getEmailDomainPolicy(db, domain);
	return policy.blocked;
}

interface IDomainCounts {
	cancelled_count: number;
	revoked_count: number;
}

async function resetBlockedEmails(
	trx: Transaction<TDatabase>,
	counts: Map<string, IDomainCounts>,
	adminId: string,
	request: NextRequest,
	now: number
) {
	const domains = [...counts.keys()];
	const candidates = trx
		.selectFrom(USER_TABLE_NAME)
		.select([
			'id',
			'email',
			'email_pending',
			sql<
				string | null
			>`substr(email_normalized, instr(email_normalized, '@') + 1)`.as(
				'verified_domain'
			),
			sql<
				string | null
			>`substr(email_pending_normalized, instr(email_pending_normalized, '@') + 1)`.as(
				'pending_domain'
			),
		])
		.as('candidates');
	const users = await trx
		.selectFrom(candidates)
		.selectAll()
		.where((eb) =>
			eb.or([
				eb('verified_domain', 'in', domains),
				eb('pending_domain', 'in', domains),
			])
		)
		.execute();
	for (const user of users) {
		const verified = counts.get(user.verified_domain ?? '');
		const pending = counts.get(user.pending_domain ?? '');
		const shouldKeepPending =
			pending === undefined && user.pending_domain !== null;
		await trx
			.updateTable(USER_TABLE_NAME)
			.set(({ eb, ref }) => ({
				...(verified === undefined ? {} : CLEARED_VERIFIED_EMAIL),
				...(shouldKeepPending ? {} : CLEARED_PENDING_EMAIL),
				email_verification_revision: eb(
					ref('email_verification_revision'),
					'+',
					1
				),
				updated_at: now,
			}))
			.where('id', '=', user.id)
			.execute();
		if (pending !== undefined) {
			pending.cancelled_count++;
		}
		if (verified !== undefined) {
			verified.revoked_count++;
			await writeAccountAuditLogInTransaction(
				trx,
				createAccountAdminAuditLogInput({
					action: ACCOUNT_AUDIT_ACTION_MAP.adminEmailVerificationRevokeEmail,
					adminId,
					metadata: {
						invalidated_pending_email:
							pending === undefined ? null : user.email_pending,
						pending_email: shouldKeepPending
							? user.email_pending
							: null,
						revoked_email: user.email,
					},
					request,
					targetId: user.id,
					targetType: 'user',
				}),
				now
			);
		}
	}
}

export async function updateEmailDomainBlocklist({
	adminId,
	blocked,
	domains: lines,
	request,
}: {
	adminId: string;
	blocked: boolean;
	domains: ReadonlyArray<string>;
	request: NextRequest;
}) {
	const domains = new Set<string>();
	const invalidLines: number[] = [];
	for (const [index, line] of lines.entries()) {
		const trimmed = line.trim();
		if (trimmed === '') {
			continue;
		}
		const domain = trimmed.replace(/^@/u, '');
		if (isValidEmailDomain(domain)) {
			domains.add(domain.toLowerCase());
		} else {
			invalidLines.push(index + 1);
		}
	}
	if (invalidLines.length > 0 || domains.size === 0) {
		return { invalidLines, status: 'invalid' as const };
	}
	const db = await getAccountDatabase();
	return db.transaction().execute(async (trx) => {
		const now = Date.now();
		const changed = blocked
			? await trx
					.insertInto(BLOCKED_DOMAIN_TABLE_NAME)
					.values([...domains].map((domain) => ({ domain })))
					.onConflict((conflict) =>
						conflict
							.column('domain')
							.doUpdateSet({
								blocked: 1,
								revision: sql<number>`revision + 1`,
							})
							.where('blocked', '=', 0)
					)
					.returning('domain')
					.execute()
			: await trx
					.updateTable(BLOCKED_DOMAIN_TABLE_NAME)
					.set({ blocked: 0 })
					.where('blocked', '=', 1)
					.where('domain', 'in', [...domains])
					.returning('domain')
					.execute();
		const counts = new Map<string, IDomainCounts>();
		for (const { domain } of changed) {
			counts.set(domain, { cancelled_count: 0, revoked_count: 0 });
		}
		if (blocked && counts.size > 0) {
			await resetBlockedEmails(trx, counts, adminId, request, now);
		}
		const totals = {
			cancelled_count: 0,
			changed_count: changed.length,
			revoked_count: 0,
		};
		for (const [domain, affected] of counts) {
			totals.cancelled_count += affected.cancelled_count;
			totals.revoked_count += affected.revoked_count;
			await writeAccountAuditLogInTransaction(
				trx,
				createAccountAdminAuditLogInput({
					action: ACCOUNT_AUDIT_ACTION_MAP.adminEmailVerificationDomainUpdated,
					adminId,
					metadata: { blocked, domain, ...affected },
					request,
					targetId: null,
					targetType: 'email_verification_policy',
				}),
				now
			);
		}
		return { status: 'ok' as const, totals };
	});
}
