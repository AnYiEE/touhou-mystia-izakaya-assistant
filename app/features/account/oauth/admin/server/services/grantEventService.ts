import { type TOAuthActorType } from '@/domain/account/contracts';

import type {
	IAccountUserSummary,
	IAdminOAuthGrantEventListData,
	IAdminOAuthGrantEventRecord,
	TAdminOAuthGrantEvent,
} from '@/features/account/contracts';
import { cleanupOAuthGrantEventsBestEffort } from '@/features/account/oauth/server/grantEventCleanup';
import {
	type IAdminOAuthGrantEventListOptions as IRepositoryAdminOAuthGrantEventListOptions,
	listAdminOAuthGrantEvents,
} from '@/features/account/oauth/server/persistence/grantEvents';
import { createAccountUserSummary } from '@/features/account/server/presentation/user';
import {
	checkAdminPagination,
	getReachableAdminTotalCount,
} from '@/features/admin/server/pagination';
import { checkAdminTimeRange } from '@/features/admin/server/validation/timeRange';

import {
	isNonNegativeSafeInteger,
	isPositiveSafeInteger,
} from '@/shared/utilities/numbers/check';

export type TAdminOAuthGrantEventServiceError = 'invalid-object-structure';

export type TAdminOAuthGrantEventServiceResult<TData> =
	| { data: TData; status: 'ok' }
	| { error: TAdminOAuthGrantEventServiceError; status: 'error' };

export const ADMIN_OAUTH_GRANT_EVENT_SERVICE_ERROR_STATUS_MAP: Record<
	TAdminOAuthGrantEventServiceError,
	number
> = { 'invalid-object-structure': 400 };

export interface IAdminOAuthGrantEventListOptions {
	actorId?: string;
	actorType?: TOAuthActorType;
	clientId?: string;
	endTime?: number;
	event?: TAdminOAuthGrantEvent;
	page: number;
	pageSize: number;
	query?: string;
	startTime?: number;
	userId?: string;
}

function checkGrantEvent(value: TAdminOAuthGrantEvent | undefined) {
	return [
		undefined,
		'admin_revoked',
		'client_deleted',
		'grant_created',
		'grant_refreshed',
		'user_revoked',
	].includes(value);
}

function checkActorType(value: TOAuthActorType | undefined) {
	return [undefined, 'admin', 'client', 'system', 'user'].includes(value);
}

function checkListOptions(options: IAdminOAuthGrantEventListOptions) {
	return (
		checkAdminPagination(options) &&
		checkGrantEvent(options.event) &&
		checkActorType(options.actorType) &&
		checkAdminTimeRange(options)
	);
}

function createNullableUserSummary(
	event: Awaited<
		ReturnType<typeof listAdminOAuthGrantEvents>
	>['events'][number]
): IAccountUserSummary | null {
	if (
		event.user_id === null ||
		event.user_created_at === null ||
		event.user_state_epoch === null ||
		event.user_status === null ||
		event.user_sync_generation === null ||
		event.user_sync_status === null ||
		event.username === null ||
		event.username_normalized === null
	) {
		return null;
	}

	return createAccountUserSummary({
		created_at: event.user_created_at,
		id: event.user_id,
		last_login_at: event.user_last_login_at,
		nickname: event.user_nickname,
		state_epoch: event.user_state_epoch,
		status: event.user_status,
		sync_generation: event.user_sync_generation,
		sync_status: event.user_sync_status,
		username: event.username,
	});
}

function createGrantEventRecord(
	event: Awaited<
		ReturnType<typeof listAdminOAuthGrantEvents>
	>['events'][number]
): IAdminOAuthGrantEventRecord {
	if (
		!isPositiveSafeInteger(event.event_id) ||
		!isNonNegativeSafeInteger(event.event_created_at)
	) {
		throw new Error('invalid-oauth-grant-event-record');
	}

	return {
		actor_id: event.actor_id,
		actor_type: event.actor_type,
		client:
			event.client_id === null ||
			event.client_name === null ||
			event.client_updated_at === null
				? null
				: {
						disabled_at: event.client_disabled_at,
						id: event.client_id,
						name: event.client_name,
						updated_at: event.client_updated_at,
					},
		created_at: event.event_created_at,
		event: event.event,
		id: event.event_id,
		reason: event.reason,
		user: createNullableUserSummary(event),
	};
}

function createRepositoryListOptions(
	options: IAdminOAuthGrantEventListOptions
): IRepositoryAdminOAuthGrantEventListOptions {
	return {
		limit: options.pageSize,
		offset: (options.page - 1) * options.pageSize,
		...(options.actorId === undefined ? {} : { actorId: options.actorId }),
		...(options.actorType === undefined
			? {}
			: { actorType: options.actorType }),
		...(options.clientId === undefined
			? {}
			: { clientId: options.clientId }),
		...(options.endTime === undefined ? {} : { endTime: options.endTime }),
		...(options.event === undefined ? {} : { event: options.event }),
		...(options.query === undefined ? {} : { query: options.query }),
		...(options.startTime === undefined
			? {}
			: { startTime: options.startTime }),
		...(options.userId === undefined ? {} : { userId: options.userId }),
	};
}

export async function listAdminOAuthGrantEventRecords(
	options: IAdminOAuthGrantEventListOptions
): Promise<TAdminOAuthGrantEventServiceResult<IAdminOAuthGrantEventListData>> {
	if (!checkListOptions(options)) {
		return { error: 'invalid-object-structure', status: 'error' };
	}
	void cleanupOAuthGrantEventsBestEffort();

	const { events, totalCount } = await listAdminOAuthGrantEvents(
		createRepositoryListOptions(options)
	);
	const reachableTotalCount = getReachableAdminTotalCount(
		totalCount,
		options.pageSize
	);

	return {
		data: {
			events: events.map(createGrantEventRecord),
			page: options.page,
			page_size: options.pageSize,
			total_count: reachableTotalCount,
			total_pages: Math.ceil(reachableTotalCount / options.pageSize),
		},
		status: 'ok',
	};
}
