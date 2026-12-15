import {
	type TAccountSyncStatus,
	type TEmailVerificationSendPurpose,
	type TEmailVerificationSendSource,
	type TEmailVerificationSendStatus,
	type TOAuthActorType,
	type TOAuthGrantEvent,
	type TUserStatus,
} from '@/domain/account/contracts';
import { type IFeatureAccessResponse } from '@/domain/featureAccess/contracts';

import { type TLocale } from '@/shared/i18n/locale';

import { type ACCOUNT_COOKIE_NAME_MAP } from './constants';
import type { IAccountSyncMeta } from './sync/contracts';

export type TAccountCookieNameMap = typeof ACCOUNT_COOKIE_NAME_MAP;

export type TOAuthClientNameTranslations = Partial<Record<TLocale, string>>;

export interface IAuthRegisterBody {
	nickname?: string | null;
	password: string;
	username: string;
}

export interface IAuthLoginBody {
	password: string;
	username: string;
}

export interface IAuthLoginSuccessResponse {
	csrf_token: string;
	email_verification_enabled: boolean;
	feature_access: IFeatureAccessResponse;
	has_password: boolean;
	password_must_change: boolean;
	user: IAccountUserProfile;
}

export interface IAccountMeSuccessResponse {
	csrf_token: string;
	email_verification_enabled: boolean;
	feature_access: IFeatureAccessResponse;
	featureEnabled: true;
	has_password: boolean;
	isLoggedIn: true;
	password_must_change: boolean;
	state_epoch: number;
	syncMeta: IAccountSyncMeta;
	user: IAccountUserProfile;
}

export interface IAccountMeAnonymousResponse {
	csrf_token: null;
	email_verification_enabled: false;
	feature_access: IFeatureAccessResponse;
	featureEnabled: true;
	has_password: false;
	isLoggedIn: false;
	password_must_change: false;
	state_epoch: null;
	syncMeta: null;
	user: null;
}

export type TAccountMeResponse =
	IAccountMeAnonymousResponse | IAccountMeSuccessResponse;

export type TAccountFeatureViewer =
	| { isAuthenticated: false }
	| {
			isAuthenticated: true;
			nickname: string | null;
			userId: string;
			username: string;
	  };

export interface IAuthChangePasswordBody {
	current_password: string;
	new_password: string;
}

export interface IAuthInitialPasswordBody {
	new_password: string;
}

export interface IAccountProfileUpdateBody {
	current_password?: string;
	nickname?: string | null;
	username?: string;
}

export type TEmailVerificationStatus = 'unverified' | 'verified';

export type TEmailVerificationSource = 'admin' | 'both' | 'email' | null;

export interface IAccountEmailVerificationRecentSend {
	completed_at: number | null;
	email: string;
	error_category: TEmailVerificationSendErrorCategory | null;
	requested_at: number;
	source: TEmailVerificationSendSource;
	status: TEmailVerificationSendStatus;
}

export interface IAccountEmailVerificationProfile {
	admin_bypass_at: number | null;
	has_active_link: boolean;
	pending_email: string | null;
	recent_send: IAccountEmailVerificationRecentSend | null;
	revision: number;
	source: TEmailVerificationSource;
	status: TEmailVerificationStatus;
	verified_at: number | null;
	verified_email: string | null;
}

export interface IAccountEmailVerificationState extends IAccountEmailVerificationProfile {
	cooldown_seconds_remaining: number;
	enabled: boolean;
	target_cooldown_seconds_remaining: number;
}

export type TEmailVerificationSendErrorCategory =
	| 'config'
	| 'policy'
	| 'quota'
	| 'rateLimit'
	| 'recipient'
	| 'request'
	| 'temporary'
	| 'unknown';

export type TEmailVerificationLinkState =
	| { kind: 'confirm'; email: string; username: string }
	| { kind: 'account-disabled' }
	| { kind: 'email-conflict' }
	| { kind: 'feature-unavailable' }
	| { kind: 'invalid' }
	| { kind: 'temporary' }
	| { kind: 'used'; username: string };

export interface IEmailVerificationSendBody {
	current_password?: string;
	email: string;
}

export interface IEmailVerificationConfirmBody {
	token: string;
}

export interface IEmailVerificationRemoveBody {
	current_password?: string;
}

export interface IEmailVerificationReauthenticationVerifyBody {
	response: unknown;
}

export interface IEmailVerificationMutationData {
	email_verification: IAccountEmailVerificationState;
	message: string;
}

export interface IAccountSessionRecord {
	created_at: number;
	id: string;
	ip_summary: TAccountSessionIpSummary;
	is_current: boolean;
	last_seen_at: number;
	user_agent_summary: IAccountSessionUserAgentSummary;
}

export type TAccountSessionIpSummary =
	| { kind: 'direct' }
	| { kind: 'masked'; value: string }
	| { kind: 'recorded' }
	| { kind: 'unknown' };

export interface IAccountSessionUserAgentSummary {
	browser: string | null;
	isDeviceUnknown: boolean;
	platform: string | null;
}

export interface IAccountSessionListData {
	sessions: IAccountSessionRecord[];
}

export interface IAccountSessionInitialData extends IAccountSessionListData {
	rendered_at: number;
	user_id: string;
}

export interface IWebauthnCredentialSummary {
	backed_up: boolean;
	created_at: number;
	device_type: string;
	id: string;
	last_used_at: number | null;
	name: string | null;
}

export interface IWebauthnCredentialListData {
	credentials: IWebauthnCredentialSummary[];
	rp_id: string;
}

export interface IAccountWebauthnInitialData extends IWebauthnCredentialListData {
	rendered_at: number;
	user_id: string;
}

export interface IAdminLoginBody {
	password: string;
	username: string;
}

export interface IAdminResetPasswordBody {
	password: string;
}

export interface IAdminOAuthClientProfile {
	active_secret_count: number;
	backchannel_logout_uri: string | null;
	created_at: number;
	custom_scheme_redirect_uris: string[];
	disabled_at: number | null;
	https_redirect_uris: string[];
	id: string;
	loopback_redirect_paths: string[];
	name: string;
	name_translations: TOAuthClientNameTranslations;
	updated_at: number;
}

export interface IAdminOAuthClientListRecord extends IAdminOAuthClientProfile {
	grant_count: number;
	last_secret_used_at: number | null;
}

export interface IAdminOAuthClientListMetrics {
	active_client_count: number;
	active_grant_count: number;
	disabled_client_count: number;
}

export interface IAdminOAuthClientListData {
	clients: IAdminOAuthClientListRecord[];
	metrics: IAdminOAuthClientListMetrics;
	page: number;
	page_size: number;
	total_count: number;
	total_pages: number;
}

export interface IAdminOAuthClientDetailData {
	client: IAdminOAuthClientProfile;
}

export interface IAdminOAuthClientCreateBody {
	backchannel_logout_uri: string | null;
	custom_scheme_redirect_uris: string[];
	https_redirect_uris: string[];
	id: string;
	loopback_redirect_paths: string[];
	name: string;
	name_translations: TOAuthClientNameTranslations;
}

export interface IAdminOAuthClientUpdateBody extends IAdminOAuthClientCreateBody {
	disabled: boolean;
}

export interface IAdminOAuthClientMutationData {
	client: IAdminOAuthClientProfile;
	client_secret?: string;
}

export type TAdminOAuthClientSecretStatus = 'active' | 'disabled' | 'revoked';

export interface IAdminOAuthClientSecretRecord {
	client_id: string;
	created_at: number;
	created_by_admin: string | null;
	disabled_at: number | null;
	id: string;
	label: string | null;
	last_used_at: number | null;
	position: number;
	revoked_at: number | null;
	secret_hash_prefix: string;
	status: TAdminOAuthClientSecretStatus;
}

export interface IAdminOAuthClientSecretListData {
	client: IAdminOAuthClientProfile;
	secrets: IAdminOAuthClientSecretRecord[];
}

export interface IAdminOAuthClientSecretCreateBody {
	label?: string;
}

export interface IAdminOAuthClientSecretUpdateBody {
	disabled?: boolean;
	label?: string | null;
}

export interface IAdminOAuthClientSecretMutationData {
	client: IAdminOAuthClientProfile;
	client_secret?: string;
	message: string;
	secret: IAdminOAuthClientSecretRecord;
}

export interface IAdminOAuthClientUserGrant {
	created_at: number;
	updated_at: number;
	user: IAccountUserSummary;
}

export interface IAdminOAuthClientUsersData {
	grants: IAdminOAuthClientUserGrant[];
	page: number;
	page_size: number;
	total_count: number;
	total_pages: number;
}

export interface IAdminOAuthUserClientGrant {
	client: {
		disabled_at: number | null;
		id: string;
		name: string;
		updated_at: number;
	};
	created_at: number;
	updated_at: number;
}

export interface IAdminOAuthUserGrantsData {
	grants: IAdminOAuthUserClientGrant[];
	page: number;
	page_size: number;
	total_count: number;
	total_pages: number;
}

export interface IAdminOAuthGrantRecord {
	client: {
		disabled_at: number | null;
		id: string;
		name: string;
		updated_at: number;
	};
	created_at: number;
	updated_at: number;
	user: IAccountUserSummary;
}

export interface IAdminOAuthGrantListData {
	grants: IAdminOAuthGrantRecord[];
	page: number;
	page_size: number;
	total_count: number;
	total_pages: number;
}

export interface IAdminOAuthGrantRevokeBody {
	reason?: string;
}

export interface IAdminOAuthGrantMutationData {
	message: string;
	revoked_count?: number;
}

export type TAdminOAuthGrantEvent = TOAuthGrantEvent;

export interface IAdminOAuthGrantEventRecord {
	actor_id: string | null;
	actor_type: TOAuthActorType;
	client: {
		disabled_at: number | null;
		id: string;
		name: string;
		updated_at: number;
	} | null;
	created_at: number;
	event: TAdminOAuthGrantEvent;
	id: number;
	reason: string | null;
	user: IAccountUserSummary | null;
}

export interface IAdminOAuthGrantEventListData {
	events: IAdminOAuthGrantEventRecord[];
	page: number;
	page_size: number;
	total_count: number;
	total_pages: number;
}

export interface IAdminAuditLogRecord {
	action: string;
	actor_id: string | null;
	actor_type: TOAuthActorType;
	created_at: number;
	id: number;
	metadata: Record<string, unknown>;
	scope: string;
	target_id: string | null;
	target_type: string;
}

export interface IAdminAuditLogListData {
	logs: IAdminAuditLogRecord[];
	page: number;
	page_size: number;
	total_count: number;
	total_pages: number;
}

export interface IAccountUserSummary {
	created_at: number;
	id: string;
	last_login_at: number | null;
	nickname: string | null;
	state_epoch: number;
	status: TUserStatus;
	sync_generation: number;
	sync_status: TAccountSyncStatus;
	username: string;
}

export interface IAccountUserProfile extends IAccountUserSummary {
	email_verification: IAccountEmailVerificationProfile;
}

export interface IAdminMeData {
	auth_source: 'credentials' | 'user';
	csrf_token: string;
	username: string;
}

export interface IAdminUserListData {
	page: number;
	page_size: number;
	total_count: number;
	total_pages: number;
	users: IAccountUserProfile[];
}

export interface IAdminUserDetailData {
	email_verification: {
		sends: IAdminEmailVerificationSendRecord[];
		state: IAccountEmailVerificationState;
	};
	has_password: boolean;
	namespaces: Array<{
		namespace: string;
		revision: number;
		schema_version: number;
		updated_at: number;
	}>;
	passkeys: IWebauthnCredentialSummary[];
	session_count: number;
	user: IAccountUserProfile;
}

export type TAdminEmailVerificationStatus =
	'admin' | 'pending' | 'unverified' | 'verified';

export interface IAdminEmailVerificationSendRecord {
	completed_at: number | null;
	email: string;
	error_code: string | null;
	id: number;
	locale: TLocale;
	provider: string;
	provider_event_id: string | null;
	purpose: TEmailVerificationSendPurpose;
	request_id: string | null;
	requested_at: number;
	source: TEmailVerificationSendSource;
	status: TEmailVerificationSendStatus;
}

export interface IAdminEmailVerificationRecord {
	email_verification: IAccountEmailVerificationState;
	latest_send: IAdminEmailVerificationSendRecord | null;
	user: IAccountUserProfile;
}

export interface IAdminEmailVerificationMetrics {
	admin_bypass_count: number;
	failed_send_count: number;
	pending_count: number;
	unverified_count: number;
	verified_count: number;
}

export interface IAdminEmailVerificationListData {
	blocked_domains: string[];
	enabled: boolean;
	mail_configuration_ready: boolean;
	metrics: IAdminEmailVerificationMetrics;
	page: number;
	page_size: number;
	records: IAdminEmailVerificationRecord[];
	total_count: number;
	total_pages: number;
}

export interface IAccountOAuthGrantClient {
	id: string;
	name: string;
}

export interface IAccountOAuthGrant {
	client: IAccountOAuthGrantClient;
	created_at: number;
	updated_at: number;
}

export interface IAccountOAuthGrantListData {
	grants: IAccountOAuthGrant[];
}

export interface IAccountOAuthGrantInitialData extends IAccountOAuthGrantListData {
	rendered_at: number;
	user_id: string;
}
