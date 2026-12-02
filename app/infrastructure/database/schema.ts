import {
	type Generated,
	type Insertable,
	type Selectable,
	type Updateable,
} from 'kysely';

import {
	type TAccountSsoCallbackEvent,
	type TAccountSyncStatus,
	type TEmailVerificationSendPurpose,
	type TEmailVerificationSendSource,
	type TEmailVerificationSendStatus,
	type TEmailVerificationTokenInvalidationReason,
	type TEmailVerificationTokenState,
	type TSsoActorType,
	type TSsoCallbackDeliveryStatus,
	type TSsoGrantEvent,
	type TUserStatus,
} from '@/domain/account/contracts';
import {
	type TAnnouncementAudience,
	type TAnnouncementLevel,
	type TAnnouncementVersionAction,
} from '@/domain/announcements/contracts';
import {
	type TFeatureAccessLevel,
	type TFeatureAccessOverrideEffect,
} from '@/domain/featureAccess/contracts';
import type { TLoginGateModuleKey } from '@/domain/loginGate/contracts';

import { type TLocale } from '@/shared/i18n/locale';

export type TSsoCallbackEvent = TAccountSsoCallbackEvent;

interface ITableAnnouncement {
	audience: TAnnouncementAudience;
	created_at: number;
	deleted_at: number | null;
	dismissible: number;
	enabled: number;
	ends_at: number | null;
	html: string;
	id: string;
	level: TAnnouncementLevel;
	locale_updated_at_json: string;
	locales_json: string;
	priority: number;
	revision: number;
	starts_at: number | null;
	target_user_ids_json: string;
	title: string;
	translations_json: string;
	updated_at: number;
}

interface ITableAnnouncementDismissal {
	announcement_id: string;
	announcement_updated_at: number;
	dismissed_at: number;
	locale: string;
	user_id: string;
}

interface ITableAnnouncementVersion {
	action: TAnnouncementVersionAction;
	announcement_id: string;
	changed_at: number;
	changed_by: string | null;
	changed_fields_json: string;
	id: Generated<number>;
	revision: number;
	snapshot_json: string;
}

interface ITableFeatureAccessGroup {
	created_at: number;
	created_by_admin: string | null;
	description: string;
	id: string;
	name: string;
	name_normalized: string;
	updated_at: number;
}

interface ITableFeatureAccessGroupMember {
	created_at: number;
	created_by_admin: string | null;
	group_id: string;
	user_id: string;
}

interface ITableFeatureAccessGroupModule {
	group_id: string;
	module_key: string;
}

interface ITableFeatureModulePolicy {
	access_level: TFeatureAccessLevel;
	module_key: string;
	updated_at: number;
	updated_by_admin: string | null;
}

interface ITableLoginGateModule {
	enabled: number;
	force_login: number;
	gate_key: TLoginGateModuleKey;
	limit_count: number;
	revision: number;
	updated_at: number;
	updated_by_admin: string | null;
	window_seconds: number;
}

interface ITableLoginGateSetting {
	enabled: number;
	force_login: number;
	key: string;
	updated_at: number;
	updated_by_admin: string | null;
}

interface ITableUser {
	created_at: number;
	deleted_at: number | null;
	email: string | null;
	email_admin_bypass_at: number | null;
	email_admin_bypass_by: string | null;
	email_normalized: string | null;
	email_pending: string | null;
	email_pending_normalized: string | null;
	email_token_hash: string | null;
	email_token_invalidated_reason: TEmailVerificationTokenInvalidationReason | null;
	email_token_state: TEmailVerificationTokenState | null;
	email_token_updated_at: number | null;
	email_verification_revision: Generated<number>;
	email_verified_at: number | null;
	id: string;
	last_login_at: number | null;
	nickname: string | null;
	nickname_normalized: string | null;
	password_reset_email_normalized: string | null;
	password_reset_expires_at: number | null;
	password_reset_requested_at: number | null;
	password_reset_token_hash: string | null;
	state_epoch: number;
	status: TUserStatus;
	sync_generation: number;
	sync_status: TAccountSyncStatus;
	updated_at: number;
	username: string;
	username_normalized: string;
}

interface ITableEmailVerificationSend {
	completed_at: number | null;
	email: string;
	email_normalized: string;
	error_code: string | null;
	id: Generated<number>;
	locale: TLocale;
	provider: string;
	provider_event_id: string | null;
	purpose: TEmailVerificationSendPurpose;
	request_id: string | null;
	requested_at: number;
	source: TEmailVerificationSendSource;
	status: TEmailVerificationSendStatus;
	user_id: string;
}

interface ITableEmailVerificationPolicy {
	key: string;
	enabled: number;
	revision: number;
	updated_at: number;
	updated_by_admin: string | null;
}

interface ITableUserCredential {
	failed_attempts: number;
	locked_until: number | null;
	password_hash: string;
	password_must_change: number;
	password_set: number;
	updated_at: number;
	user_id: string;
}

interface ITableUserFeatureAccessOverride {
	created_at: number;
	created_by_admin: string | null;
	effect: TFeatureAccessOverrideEffect;
	module_key: string;
	updated_at: number;
	updated_by_admin: string | null;
	user_id: string;
}

interface ITableSession {
	created_at: number;
	id: string;
	ip_address: string;
	last_seen_at: number;
	token_hash: string;
	user_agent: string;
	user_id: string;
}

interface ITableSiteRuntimeState {
	expires_at: number;
	key: string;
	operation_id: string;
	started_at: number;
}

interface ITableSsoCallbackQueue {
	attempts: number;
	client_id: string;
	created_at: number;
	event: TSsoCallbackEvent;
	generation: number;
	id: Generated<number>;
	last_error: string | null;
	lease_expires_at: number | null;
	lease_token: string | null;
	metadata_json: string;
	next_retry_at: number;
	timestamp: number;
	user_id: string | null;
}

interface ITableSsoClient {
	cancel_redirect_uri: string | null;
	created_at: number;
	custom_scheme_redirect_uris: string;
	deleted_at: number | null;
	deleted_by_admin: string | null;
	disabled_at: number | null;
	https_redirect_uris: string;
	id: string;
	loopback_redirect_paths: string;
	name: string;
	name_translations_json: string;
	secret_hashes: string;
	status_callback_url: string | null;
	updated_at: number;
}

interface ITableSsoClientSecret {
	client_id: string;
	created_at: number;
	created_by_admin: string | null;
	disabled_at: number | null;
	id: string;
	label: string | null;
	last_used_at: number | null;
	position: number;
	revoked_at: number | null;
	secret_hash: string;
}

interface ITableSsoGrantEvent {
	actor_id: string | null;
	actor_type: TSsoActorType;
	client_id: string;
	created_at: number;
	event: TSsoGrantEvent;
	id: Generated<number>;
	reason: string | null;
	user_id: string;
}

interface ITableSsoCallbackDelivery {
	attempt: number;
	client_id: string;
	created_at: number;
	duration_ms: number | null;
	error: string | null;
	event: TSsoCallbackEvent;
	http_status: number | null;
	id: Generated<number>;
	metadata_json: string;
	queue_key: string;
	status: TSsoCallbackDeliveryStatus;
	user_id: string | null;
}

interface ITableAccountAuditLog {
	action: string;
	actor_id: string | null;
	actor_type: TSsoActorType;
	created_at: number;
	id: Generated<number>;
	ip_hash: string | null;
	metadata_json: string;
	scope: string;
	target_id: string | null;
	target_type: string;
	user_agent_hash: string | null;
}

interface ITableSsoTicket {
	client_id: string;
	code_challenge: string;
	created_at: number;
	expires_at: number;
	redirect_uri: string;
	revoked_at: number | null;
	revoked_reason: string | null;
	ticket_hash: string;
	used_at: number | null;
	user_id: string;
}

interface ITableSsoUserClientGrant {
	client_id: string;
	created_at: number;
	updated_at: number;
	user_id: string;
}

interface ITableUserState {
	data: string;
	namespace: string;
	revision: number;
	schema_version: number;
	updated_at: number;
	user_id: string;
}

interface ITableUserWebauthnCredential {
	aaguid: string | null;
	backed_up: number;
	counter: number;
	created_at: number;
	credential_id: string;
	device_type: string;
	id: string;
	last_used_at: number | null;
	name: string | null;
	public_key: string;
	transports: string;
	user_id: string;
}

interface ITableWebauthnChallenge {
	challenge: string;
	created_at: number;
	expires_at: number;
	id: string;
	purpose: string;
	user_id: string | null;
}

export type TFeatureAccessGroup = Selectable<ITableFeatureAccessGroup>;
export type TFeatureAccessGroupNew = Insertable<ITableFeatureAccessGroup>;
export type TFeatureAccessGroupUpdate = Updateable<ITableFeatureAccessGroup>;

export type TFeatureAccessGroupMember =
	Selectable<ITableFeatureAccessGroupMember>;
export type TFeatureAccessGroupMemberNew =
	Insertable<ITableFeatureAccessGroupMember>;
export type TFeatureAccessGroupMemberUpdate =
	Updateable<ITableFeatureAccessGroupMember>;

export type TFeatureAccessGroupModule =
	Selectable<ITableFeatureAccessGroupModule>;
export type TFeatureAccessGroupModuleNew =
	Insertable<ITableFeatureAccessGroupModule>;

export type TFeatureModulePolicy = Selectable<ITableFeatureModulePolicy>;
export type TFeatureModulePolicyNew = Insertable<ITableFeatureModulePolicy>;
export type TFeatureModulePolicyUpdate = Updateable<ITableFeatureModulePolicy>;

export type TLoginGateModule = Selectable<ITableLoginGateModule>;
export type TLoginGateModuleNew = Insertable<ITableLoginGateModule>;
export type TLoginGateModuleUpdate = Updateable<ITableLoginGateModule>;

export type TLoginGateSetting = Selectable<ITableLoginGateSetting>;
export type TLoginGateSettingNew = Insertable<ITableLoginGateSetting>;
export type TLoginGateSettingUpdate = Updateable<ITableLoginGateSetting>;

export type TUser = Selectable<ITableUser>;
export type TUserNew = Insertable<ITableUser>;
export type TUserUpdate = Updateable<ITableUser>;

export type TEmailVerificationSend = Selectable<ITableEmailVerificationSend>;
export type TEmailVerificationSendNew = Insertable<ITableEmailVerificationSend>;
export type TEmailVerificationSendUpdate =
	Updateable<ITableEmailVerificationSend>;

export type TEmailVerificationPolicy =
	Selectable<ITableEmailVerificationPolicy>;
export type TEmailVerificationPolicyNew =
	Insertable<ITableEmailVerificationPolicy>;
export type TEmailVerificationPolicyUpdate =
	Updateable<ITableEmailVerificationPolicy>;

export type TUserCredential = Selectable<ITableUserCredential>;
export type TUserCredentialNew = Insertable<ITableUserCredential>;
export type TUserCredentialUpdate = Updateable<ITableUserCredential>;

export type TUserFeatureAccessOverride =
	Selectable<ITableUserFeatureAccessOverride>;
export type TUserFeatureAccessOverrideNew =
	Insertable<ITableUserFeatureAccessOverride>;
export type TUserFeatureAccessOverrideUpdate =
	Updateable<ITableUserFeatureAccessOverride>;

export type TSession = Selectable<ITableSession>;
export type TSessionNew = Insertable<ITableSession>;
export type TSessionUpdate = Updateable<ITableSession>;

export type TSiteRuntimeState = Selectable<ITableSiteRuntimeState>;
export type TSiteRuntimeStateNew = Insertable<ITableSiteRuntimeState>;
export type TSiteRuntimeStateUpdate = Updateable<ITableSiteRuntimeState>;

export type TSsoCallbackQueue = Selectable<ITableSsoCallbackQueue>;
export type TSsoCallbackQueueNew = Insertable<ITableSsoCallbackQueue>;
export type TSsoCallbackQueueUpdate = Updateable<ITableSsoCallbackQueue>;

export type TAnnouncement = Selectable<ITableAnnouncement>;
export type TAnnouncementNew = Insertable<ITableAnnouncement>;
export type TAnnouncementUpdate = Updateable<ITableAnnouncement>;

export type TAnnouncementDismissal = Selectable<ITableAnnouncementDismissal>;
export type TAnnouncementDismissalNew = Insertable<ITableAnnouncementDismissal>;
export type TAnnouncementDismissalUpdate =
	Updateable<ITableAnnouncementDismissal>;

export type TAnnouncementVersion = Selectable<ITableAnnouncementVersion>;
export type TAnnouncementVersionNew = Insertable<ITableAnnouncementVersion>;
export type TAnnouncementVersionUpdate = Updateable<ITableAnnouncementVersion>;

export type TSsoClient = Selectable<ITableSsoClient>;
export type TSsoClientNew = Insertable<ITableSsoClient>;
export type TSsoClientUpdate = Updateable<ITableSsoClient>;

export type TSsoClientSecret = Selectable<ITableSsoClientSecret>;
export type TSsoClientSecretNew = Insertable<ITableSsoClientSecret>;
export type TSsoClientSecretUpdate = Updateable<ITableSsoClientSecret>;

export type TSsoGrantEventRecord = Selectable<ITableSsoGrantEvent>;
export type TSsoGrantEventNew = Insertable<ITableSsoGrantEvent>;
export type TSsoGrantEventUpdate = Updateable<ITableSsoGrantEvent>;

export type TSsoCallbackDelivery = Selectable<ITableSsoCallbackDelivery>;
export type TSsoCallbackDeliveryNew = Insertable<ITableSsoCallbackDelivery>;
export type TSsoCallbackDeliveryUpdate = Updateable<ITableSsoCallbackDelivery>;

export type TAccountAuditLog = Selectable<ITableAccountAuditLog>;
export type TAccountAuditLogNew = Insertable<ITableAccountAuditLog>;
export type TAccountAuditLogUpdate = Updateable<ITableAccountAuditLog>;

export type TSsoTicket = Selectable<ITableSsoTicket>;
export type TSsoTicketNew = Insertable<ITableSsoTicket>;
export type TSsoTicketUpdate = Updateable<ITableSsoTicket>;

export type TSsoUserClientGrant = Selectable<ITableSsoUserClientGrant>;
export type TSsoUserClientGrantNew = Insertable<ITableSsoUserClientGrant>;
export type TSsoUserClientGrantUpdate = Updateable<ITableSsoUserClientGrant>;

export type TUserState = Selectable<ITableUserState>;
export type TUserStateNew = Insertable<ITableUserState>;
export type TUserStateUpdate = Updateable<ITableUserState>;

export type TUserWebauthnCredential = Selectable<ITableUserWebauthnCredential>;
export type TUserWebauthnCredentialNew =
	Insertable<ITableUserWebauthnCredential>;
export type TUserWebauthnCredentialUpdate =
	Updateable<ITableUserWebauthnCredential>;

export type TWebauthnChallenge = Selectable<ITableWebauthnChallenge>;
export type TWebauthnChallengeNew = Insertable<ITableWebauthnChallenge>;
export type TWebauthnChallengeUpdate = Updateable<ITableWebauthnChallenge>;

export interface TDatabase {
	account_audit_logs: ITableAccountAuditLog;
	announcement_dismissals: ITableAnnouncementDismissal;
	announcement_versions: ITableAnnouncementVersion;
	announcements: ITableAnnouncement;
	email_verification_sends: ITableEmailVerificationSend;
	email_verification_policy: ITableEmailVerificationPolicy;
	feature_access_group_members: ITableFeatureAccessGroupMember;
	feature_access_group_modules: ITableFeatureAccessGroupModule;
	feature_access_groups: ITableFeatureAccessGroup;
	feature_module_policies: ITableFeatureModulePolicy;
	login_gate_modules: ITableLoginGateModule;
	login_gate_settings: ITableLoginGateSetting;
	sessions: ITableSession;
	site_runtime_states: ITableSiteRuntimeState;
	sso_callback_deliveries: ITableSsoCallbackDelivery;
	sso_callback_queue: ITableSsoCallbackQueue;
	sso_client_secrets: ITableSsoClientSecret;
	sso_clients: ITableSsoClient;
	sso_grant_events: ITableSsoGrantEvent;
	sso_tickets: ITableSsoTicket;
	sso_user_client_grants: ITableSsoUserClientGrant;
	user_credentials: ITableUserCredential;
	user_feature_access_overrides: ITableUserFeatureAccessOverride;
	user_state: ITableUserState;
	user_webauthn_credentials: ITableUserWebauthnCredential;
	users: ITableUser;
	webauthn_challenges: ITableWebauthnChallenge;
}
