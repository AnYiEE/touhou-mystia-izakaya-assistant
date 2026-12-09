export type TFeatureAccessLevel = 'authenticated' | 'granted' | 'public';

export type TStaticFeatureModuleKey =
	'account.sync' | 'maps.full' | 'maps.preview' | 'oauth.use';

export type TOAuthAppFeatureModuleKey = `oauth.app:${string}`;

export type TFeatureModuleKey =
	TOAuthAppFeatureModuleKey | TStaticFeatureModuleKey;

export type TFeatureAccessReason =
	'allowed' | 'denied' | 'grant-required' | 'login-required' | 'unavailable';

export type TFeatureAccessSource =
	| 'authenticated'
	| 'direct-allow'
	| 'group-allow'
	| 'implied'
	| 'override-deny'
	| 'public';

export type TFeatureAccessDirectOverride = 'allow' | 'deny' | null;

export type TFeatureAccessOverrideEffect = Exclude<
	TFeatureAccessDirectOverride,
	null
>;

export interface IFeatureAccessReasonState {
	access_level: TFeatureAccessLevel;
	allowed: boolean;
	reason: TFeatureAccessReason;
}

export interface IFeatureAccessResponse {
	modules: Readonly<Record<TFeatureModuleKey, IFeatureAccessReasonState>>;
}

export interface IFeatureAccessDefinition<
	TKey extends string = TFeatureModuleKey,
> {
	defaultAccess: TFeatureAccessLevel;
	implies?: ReadonlyArray<TKey>;
	isAvailable: boolean;
	key: TKey;
}

export interface IFeatureModuleDefinition<
	TKey extends string = TFeatureModuleKey,
> extends IFeatureAccessDefinition<TKey> {
	description: string;
	label: string;
}

export interface IEffectiveFeatureAccess<
	TKey extends string = TFeatureModuleKey,
> {
	allowed: boolean;
	directOverride: TFeatureAccessDirectOverride;
	groupIds: string[];
	moduleKey: TKey;
	policy: TFeatureAccessLevel;
	reason: TFeatureAccessReason;
	sources: TFeatureAccessSource[];
}

const OAUTH_APP_FEATURE_MODULE_PREFIX = 'oauth.app:';

export function createOAuthAppFeatureModuleKey(
	clientId: string
): TOAuthAppFeatureModuleKey {
	return `${OAUTH_APP_FEATURE_MODULE_PREFIX}${clientId}`;
}

export function isOAuthAppFeatureModuleKey(
	value: string
): value is TOAuthAppFeatureModuleKey {
	return (
		value.startsWith(OAUTH_APP_FEATURE_MODULE_PREFIX) &&
		value.length > OAUTH_APP_FEATURE_MODULE_PREFIX.length
	);
}
