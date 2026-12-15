import { type Kysely, type Transaction, sql } from 'kysely';
import { type NextRequest } from 'next/server';
import { randomUUID } from 'node:crypto';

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
	domains: string[],
	batchId: string,
	adminId: string,
	request: NextRequest,
	now: number
) {
	const blockedDomains = new Set(domains);
	let cancelledCount = 0;
	let revokedCount = 0;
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
		const isVerifiedBlocked = blockedDomains.has(
			user.verified_domain ?? ''
		);
		const isPendingBlocked = blockedDomains.has(user.pending_domain ?? '');
		const shouldKeepPending =
			!isPendingBlocked && user.pending_domain !== null;
		await trx
			.updateTable(USER_TABLE_NAME)
			.set(({ eb, ref }) => ({
				...(isVerifiedBlocked ? CLEARED_VERIFIED_EMAIL : {}),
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
		if (isPendingBlocked) {
			cancelledCount++;
		}
		if (isVerifiedBlocked) {
			revokedCount++;
		}
		await writeAccountAuditLogInTransaction(
			trx,
			createAccountAdminAuditLogInput({
				action: ACCOUNT_AUDIT_ACTION_MAP.adminEmailVerificationDomainReset,
				adminId,
				metadata: {
					batch_id: batchId,
					invalidated_pending_email: isPendingBlocked
						? user.email_pending
						: null,
					revoked_email: isVerifiedBlocked ? user.email : null,
				},
				request,
				targetId: user.id,
				targetType: 'user',
			}),
			now
		);
	}
	return {
		cancelled_count: cancelledCount,
		revoked_count: revokedCount,
	} satisfies IDomainCounts;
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
		const batchId = randomUUID();
		const affected =
			blocked && changed.length > 0
				? await resetBlockedEmails(
						trx,
						changed.map(({ domain }) => domain),
						batchId,
						adminId,
						request,
						now
					)
				: { cancelled_count: 0, revoked_count: 0 };
		const totals = { ...affected, changed_count: changed.length };
		const [firstChanged] = changed;
		if (firstChanged !== undefined) {
			await writeAccountAuditLogInTransaction(
				trx,
				createAccountAdminAuditLogInput({
					action: ACCOUNT_AUDIT_ACTION_MAP.adminEmailVerificationDomainUpdated,
					adminId,
					metadata: {
						batch_id: batchId,
						blocked,
						...(changed.length === 1
							? { domain: firstChanged.domain }
							: {}),
						...totals,
					},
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
