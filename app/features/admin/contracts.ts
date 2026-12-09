import { type TUserStatus } from '@/domain/account/contracts';

import type {
	IAdminAuditLogListData,
	IAdminEmailVerificationListData,
	IAdminMeData,
	IAdminOAuthUserGrantsData,
	IAdminUserDetailData,
	IAdminUserListData,
	TAdminEmailVerificationStatus,
} from '@/features/account/contracts';

export type TAdminApiResult<TData = Record<string, unknown>> =
	| { data: TData; status: 'ok' }
	| {
			data?: Record<string, unknown>;
			displayMessage: string;
			httpStatus: number;
			message: string;
			status: 'error';
	  };

type TAdminUserDetailRefreshApiResult<TData = Record<string, unknown>> =
	| { data: TData; detail: IAdminUserDetailData; status: 'ok' }
	| Extract<TAdminApiResult, { status: 'error' }>;

export type TAdminUserDetailApiResult<TData = Record<string, unknown>> =
	| TAdminUserDetailRefreshApiResult<TData>
	| {
			data: TData;
			detailError: Extract<TAdminApiResult, { status: 'error' }>;
			status: 'mutation-committed-detail-error';
	  }
	| Extract<TAdminApiResult, { status: 'error' }>;

export type TAdminAuthStatus =
	'authenticated' | 'checking' | 'error' | 'unauthenticated';

export interface IAdminPageInitialData {
	admin: IAdminMeData | null;
	authStatus: TAdminAuthStatus;
	credentialLoginEnabled: boolean;
	emailVerificationStatus: TAdminEmailVerificationStatus | '';
	message: string | null;
	page: number;
	query: string;
	renderedAt: number;
	status: TUserStatus | '';
	users: IAdminUserListData | null;
}

export interface IAdminDashboardInitialData {
	admin: IAdminMeData | null;
	credentialLoginEnabled: boolean;
	message: string | null;
}

export interface IAdminEmailVerificationPageInitialData extends Pick<
	IAdminPageInitialData,
	'admin' | 'authStatus' | 'credentialLoginEnabled' | 'message' | 'page'
> {
	emailVerificationList: IAdminEmailVerificationListData | null;
	emailVerificationStatus: TAdminEmailVerificationStatus | '';
	query: string;
	renderedAt: number;
	sendStatus: '' | 'failed' | 'succeeded';
}

export interface IAdminAuditInitialData {
	action: string;
	actorId: string;
	actorType: '' | IAdminAuditLogListData['logs'][number]['actor_type'];
	admin: IAdminMeData | null;
	endTime?: number;
	isAuthLoading: boolean;
	logs: IAdminAuditLogListData | null;
	message: string | null;
	query: string;
	renderedAt: number;
	scope: '' | 'account' | 'announcement' | 'oauth';
	startTime?: number;
	targetId: string;
	targetType: string;
}

export interface IAdminUserDetailInitialData {
	admin: IAdminMeData | null;
	detail: IAdminUserDetailData | null;
	isAuthLoading: boolean;
	isDetailServerLoaded: boolean;
	listHref: string;
	listLabel: string;
	message: string | null;
	oauthGrants: IAdminOAuthUserGrantsData | null;
	renderedAt: number;
	userId: string;
}

export interface IAdminListLocationState {
	emailVerificationStatus?: TAdminEmailVerificationStatus | '';
	page: number;
	query: string;
	returnTo?: 'email-verification';
	sendStatus?: '' | 'failed' | 'succeeded';
	status: TUserStatus | '';
}
