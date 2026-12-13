import { type Transaction } from 'kysely';

import type { TAuthenticatedSessionIdentity } from '@/features/account/server/persistence/contracts';
import {
	type IAnnouncementPublicItem,
	type IAnnouncementVisibleListData,
} from '@/features/announcements/contracts';
import {
	checkAnnouncementDismissalTokensCoverLocale,
	parseAnnouncementDismissalToken,
	parseAnnouncementDismissalTokens,
} from '@/features/announcements/dismissals';
import type { TAnnouncementServiceResult } from '@/features/announcements/server/contracts';
import {
	getAnnouncementVisibleText,
	renderAnnouncementHtmlTemplate,
	sanitizeAnnouncementHtml,
} from '@/features/announcements/server/html';
import {
	createAnnouncementVisibleLocaleSnapshot,
	getAnnouncementLocaleUpdatedAt,
	getVisibleAnnouncementLocalizedContent,
} from '@/features/announcements/server/localization';
import {
	checkAnnouncementIsActive,
	checkAnnouncementMatchesRequestContext,
	checkAnnouncementNumericState,
	createPublicAnnouncementItem,
	getComputedAnnouncementStatus,
} from '@/features/announcements/server/mappers';
import {
	getAnnouncementById,
	listActiveAnnouncementCandidates,
	listAnnouncementDismissalsForUser,
	runAnnouncementTransaction,
	upsertAnnouncementDismissals,
} from '@/features/announcements/server/persistence/repository';

import type {
	TAnnouncement,
	TAnnouncementDismissalNew,
	TDatabase,
	TUser,
} from '@/infrastructure/database/schema';

import {
	SUPPORTED_LOCALES,
	type TLocale,
	isLocale,
} from '@/shared/i18n/locale';
import { isNonNegativeSafeInteger } from '@/shared/utilities/numbers/check';

const DEFAULT_VISIBLE_ANNOUNCEMENT_LIMIT = 5;
const ACTIVE_CANDIDATE_BATCH_SIZE = 50;
const ACTIVE_CANDIDATE_CACHE_TTL_MS = 15 * 1000;

const activeCandidateCache = new Map<
	string,
	{ expiresAt: number; records: TAnnouncement[] }
>();

export interface IAnnouncementRequestContext {
	dismissedTokens: string[];
	isAuthenticated: boolean;
	locale: TLocale;
	nickname?: TUser['nickname'];
	now?: number;
	userId?: TUser['id'];
	username?: TUser['username'];
}

export type TLockAnnouncementDismissalSession = (
	database: Transaction<TDatabase>,
	userId: TUser['id'],
	session: TAuthenticatedSessionIdentity
) => Promise<boolean>;

function createVisibleAudienceList(isAuthenticated: boolean) {
	return isAuthenticated
		? (['all', 'authenticated', 'targeted'] as const)
		: (['all', 'anonymous'] as const);
}

function createActiveCandidateCacheKey({
	audiences,
	limit,
	locale,
	offset = 0,
}: {
	audiences: ReadonlyArray<TAnnouncement['audience']>;
	limit: number;
	locale: TLocale;
	offset?: number;
}) {
	return `${[...new Set(audiences)].sort().join(',')}:${locale}:${limit}:${offset}`;
}

interface IAnnouncementDatabaseDismissal {
	locale: TLocale;
	updatedAt: number;
}

function checkDatabaseDismissalCoversLocale(
	dismissals: ReadonlyArray<IAnnouncementDatabaseDismissal> | undefined,
	locale: TLocale,
	localeUpdatedAt: number
) {
	return (
		dismissals?.some(
			(dismissal) =>
				dismissal.locale === locale &&
				dismissal.updatedAt === localeUpdatedAt
		) === true
	);
}

export function invalidateActiveAnnouncementCandidateCache() {
	activeCandidateCache.clear();
}

async function listCachedActiveAnnouncementCandidates({
	audiences,
	limit,
	locale,
	now,
	offset = 0,
}: {
	audiences: Array<TAnnouncement['audience']>;
	limit: number;
	locale: TLocale;
	now: number;
	offset?: number;
}) {
	const key = createActiveCandidateCacheKey({
		audiences,
		limit,
		locale,
		offset,
	});
	const cached = activeCandidateCache.get(key);
	if (cached !== undefined && cached.expiresAt > Date.now()) {
		return cached.records.filter(
			(record) =>
				checkAnnouncementIsActive(record, now) &&
				getVisibleAnnouncementLocalizedContent(record, locale) !== null
		);
	}

	const records = await listActiveAnnouncementCandidates({
		audiences,
		limit,
		now,
		offset,
	});
	activeCandidateCache.set(key, {
		expiresAt: Date.now() + ACTIVE_CANDIDATE_CACHE_TTL_MS,
		records,
	});

	return records;
}

export async function getVisibleAnnouncementsForRequestContext({
	dismissedTokens,
	isAuthenticated,
	locale,
	nickname,
	now = Date.now(),
	userId,
	username,
}: IAnnouncementRequestContext): Promise<IAnnouncementVisibleListData> {
	const audiences = createVisibleAudienceList(isAuthenticated);
	const announcements: IAnnouncementPublicItem[] = [];
	const cookieDismissalsByAnnouncement =
		parseAnnouncementDismissalTokens(dismissedTokens);
	let offset = 0;

	while (announcements.length < DEFAULT_VISIBLE_ANNOUNCEMENT_LIMIT) {
		const batch = await listCachedActiveAnnouncementCandidates({
			audiences: [...audiences],
			limit: ACTIVE_CANDIDATE_BATCH_SIZE,
			locale,
			now,
			offset,
		});
		if (batch.length === 0) {
			break;
		}

		const visibleCandidates = batch.filter((announcement) =>
			checkAnnouncementMatchesRequestContext(announcement, {
				isAuthenticated,
				userId,
			})
		);
		const databaseDismissals =
			userId === undefined
				? []
				: await listAnnouncementDismissalsForUser(
						userId,
						visibleCandidates.map((announcement) => announcement.id)
					);
		if (
			!databaseDismissals.every(
				(dismissal) =>
					isNonNegativeSafeInteger(
						dismissal.announcement_updated_at
					) && isNonNegativeSafeInteger(dismissal.dismissed_at)
			)
		) {
			throw new Error('invalid-announcement-dismissal');
		}
		const databaseDismissalsByAnnouncement = new Map<
			string,
			IAnnouncementDatabaseDismissal[]
		>();
		for (const dismissal of databaseDismissals) {
			if (!isLocale(dismissal.locale)) {
				continue;
			}

			const announcementDismissals =
				databaseDismissalsByAnnouncement.get(
					dismissal.announcement_id
				) ?? [];
			announcementDismissals.push({
				locale: dismissal.locale,
				updatedAt: dismissal.announcement_updated_at,
			});
			databaseDismissalsByAnnouncement.set(
				dismissal.announcement_id,
				announcementDismissals
			);
		}

		for (const announcement of visibleCandidates) {
			const localized = getVisibleAnnouncementLocalizedContent(
				announcement,
				locale
			);
			if (localized === null) {
				continue;
			}

			const sanitizedHtml = sanitizeAnnouncementHtml(
				renderAnnouncementHtmlTemplate(
					localized.html,
					{
						nickname: nickname ?? null,
						userId: userId ?? null,
						username: username ?? null,
					},
					locale
				)
			);
			if (getAnnouncementVisibleText(sanitizedHtml).length === 0) {
				continue;
			}

			const localeUpdatedAt = getAnnouncementLocaleUpdatedAt(
				announcement,
				locale
			);
			const item = createPublicAnnouncementItem(
				announcement,
				localized,
				sanitizedHtml
			);
			if (item === null) {
				continue;
			}

			const isDismissed =
				item.dismissible &&
				(checkAnnouncementDismissalTokensCoverLocale(
					cookieDismissalsByAnnouncement.get(announcement.id),
					locale,
					localeUpdatedAt
				) ||
					checkDatabaseDismissalCoversLocale(
						databaseDismissalsByAnnouncement.get(announcement.id),
						locale,
						localeUpdatedAt
					));
			if (isDismissed) {
				continue;
			}

			announcements.push(item);
			if (announcements.length >= DEFAULT_VISIBLE_ANNOUNCEMENT_LIMIT) {
				break;
			}
		}

		offset += batch.length;
	}

	return { active: announcements.length > 0, announcements };
}

export async function dismissAnnouncementForUser(
	announcementId: string,
	locale: TLocale,
	token: string,
	userId: TUser['id'],
	session: TAuthenticatedSessionIdentity,
	lockAnnouncementDismissalSession: TLockAnnouncementDismissalSession
): Promise<
	| TAnnouncementServiceResult<{ message: 'announcement-dismissed' }>
	| { status: 'unauthorized' }
> {
	return runAnnouncementTransaction(async (database) => {
		if (
			!(await lockAnnouncementDismissalSession(database, userId, session))
		) {
			return { status: 'unauthorized' as const };
		}

		const announcement = await getAnnouncementById(
			announcementId,
			database
		);
		if (announcement === null) {
			return {
				error: 'announcement-not-found' as const,
				status: 'error' as const,
			};
		}
		if (!checkAnnouncementNumericState(announcement)) {
			return {
				error: 'announcement-invalid-state' as const,
				status: 'error' as const,
			};
		}
		const localesUpdatedAt =
			createAnnouncementVisibleLocaleSnapshot(announcement);
		const localeUpdatedAt = getAnnouncementLocaleUpdatedAt(
			announcement,
			locale
		);
		const submittedToken = parseAnnouncementDismissalToken(token);
		if (
			submittedToken?.announcementId !== announcement.id ||
			submittedToken.localesUpdatedAt[locale] !== localeUpdatedAt ||
			announcement.dismissible !== 1
		) {
			return {
				error: 'announcement-not-visible' as const,
				status: 'error' as const,
			};
		}
		if (
			getComputedAnnouncementStatus(announcement) !== 'active' ||
			!checkAnnouncementMatchesRequestContext(announcement, {
				isAuthenticated: true,
				userId,
			})
		) {
			return {
				error: 'announcement-not-visible' as const,
				status: 'error' as const,
			};
		}

		const dismissedAt = Date.now();
		const dismissalRows: TAnnouncementDismissalNew[] = [];
		for (const dismissalLocale of SUPPORTED_LOCALES) {
			const updatedAt = localesUpdatedAt[dismissalLocale];
			if (updatedAt === undefined) {
				continue;
			}

			dismissalRows.push({
				announcement_id: announcement.id,
				announcement_updated_at: updatedAt,
				dismissed_at: dismissedAt,
				locale: dismissalLocale,
				user_id: userId,
			});
		}

		await upsertAnnouncementDismissals(dismissalRows, database);

		return {
			data: { message: 'announcement-dismissed' as const },
			status: 'ok' as const,
		};
	});
}
