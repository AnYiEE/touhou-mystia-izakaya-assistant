import { type RawBuilder, sql } from 'kysely';

import {
	GMAIL_EMAIL_DOMAIN,
	GMAIL_EMAIL_DOMAINS,
	MICROSOFT_EMAIL_DOMAINS,
} from '@/domain/account/emailAddress';

export function sqliteEmailIdentity(email: RawBuilder<unknown>) {
	const normalized = sql`lower(${email})`;
	const separator = sql`instr(${normalized}, '@')`;
	const localPart = sql`substr(${normalized}, 1, ${separator} - 1)`;
	const domain = sql`substr(${normalized}, ${separator} + 1)`;
	const base = sql`substr(${localPart}, 1, instr(${localPart} || '+', '+') - 1)`;
	const gmailBase = sql`replace(${base}, '.', '')`;

	return sql<string | null>`
		case
			when ${domain} in (${sql.join(GMAIL_EMAIL_DOMAINS.map((name) => sql.lit(name)))})
				and ${gmailBase} <> ''
				then ${gmailBase} || '@' || ${sql.lit(GMAIL_EMAIL_DOMAIN)}
			when ${domain} in (${sql.join(MICROSOFT_EMAIL_DOMAINS.map((name) => sql.lit(name)))})
				and ${base} <> '' and substr(${base}, -1) <> '.'
				then ${base} || '@' || ${domain}
			else ${normalized}
		end
	`;
}
