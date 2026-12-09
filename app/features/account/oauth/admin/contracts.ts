import { type TUserStatus } from '@/domain/account/contracts';

import type {
	IAdminMeData,
	IAdminOAuthClientListData,
	IAdminOAuthClientProfile,
	IAdminOAuthClientUsersData,
	IAdminOAuthGrantListData,
} from '@/features/account/contracts';
import type { TAdminApiResult } from '@/features/admin/contracts';

export type TAdminOAuthClientApiResult<TData = Record<string, unknown>> =
	TAdminApiResult<TData>;

export interface IAdminOAuthClientsInitialData {
	admin: IAdminMeData | null;
	clients: IAdminOAuthClientListData | null;
	grant: '' | 'has' | 'none';
	isAuthLoading: boolean;
	logout: '' | 'configured' | 'missing';
	message: string | null;
	query: string;
	renderedAt: number;
	status: '' | 'active' | 'disabled';
}

export interface IAdminOAuthClientFormInitialData {
	admin: IAdminMeData | null;
	client: IAdminOAuthClientProfile | null;
	clientUsers: IAdminOAuthClientUsersData | null;
	isAuthLoading: boolean;
	isClientServerLoaded: boolean;
	loadError: string | null;
	message: string | null;
}

export interface IAdminOAuthGrantsInitialData {
	admin: IAdminMeData | null;
	clientId: string;
	clientStatus: '' | 'active' | 'disabled';
	grants: IAdminOAuthGrantListData | null;
	isAuthLoading: boolean;
	message: string | null;
	query: string;
	renderedAt: number;
	userId: string;
	userStatus: '' | TUserStatus;
}
