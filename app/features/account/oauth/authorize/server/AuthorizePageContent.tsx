import { isOAuthAppFeatureModuleKey } from '@/domain/featureAccess/contracts';

import AccountInitialStateHydrator from '@/features/account/client/components/AccountInitialStateHydrator';
import AccountOAuthGrantInitialDataHydrator from '@/features/account/client/components/AccountOAuthGrantInitialDataHydrator';
import {
	type TAccountMessageKey,
	accountMessages,
} from '@/features/account/client/messages';
import type { TAccountMeResponse } from '@/features/account/contracts';
import {
	OAuthAuthorizeAccountContextRefresh,
	OAuthAuthorizeAccountGate,
	OAuthAuthorizeAccountGateButton,
	OAuthAuthorizeControls,
	OAuthAuthorizeDetailList,
	OAuthAuthorizeDetailRow,
	OAuthAuthorizeNotice,
	OAuthAuthorizePanel,
	OAuthAuthorizeRenderedLocaleRefresh,
	authorizePanelIcons,
} from '@/features/account/oauth/authorize/client';
import FeatureAccessNotice from '@/features/featureAccess/client/components/FeatureAccessNotice';
import { presentAnonymousFeatureAccess } from '@/features/featureAccess/server/presentation';
import { readRequestLocale } from '@/features/preferences/server/requestLocale';

import { type TLocale } from '@/shared/i18n/locale';
import { type TMessageParams, translate } from '@/shared/i18n/messages';

import {
	type TOAuthAuthorizeSearchParams,
	readOAuthAuthorizeInitialData,
} from './initialData';

function t(locale: TLocale, key: TAccountMessageKey, params?: TMessageParams) {
	return translate(accountMessages, locale, key, params);
}

async function createOAuthAuthorizeLoggedOutAccountState(locale: TLocale) {
	return {
		csrf_token: null,
		email_verification_enabled: false,
		feature_access: await presentAnonymousFeatureAccess(locale),
		featureEnabled: true,
		has_password: false,
		isLoggedIn: false,
		password_must_change: false,
		state_epoch: null,
		syncMeta: null,
		user: null,
	} as const satisfies TAccountMeResponse;
}

function OAuthAuthorizeMessage({
	locale,
	status,
}: {
	locale: TLocale;
	status: string | null;
}) {
	const message =
		status === 'cancelled'
			? t(locale, 'account.oauth.status.authorizationCancelled')
			: status === 'expired'
				? t(locale, 'account.oauth.status.authorizationExpired')
				: status === 'rate-limited'
					? t(locale, 'account.oauth.status.rateLimited')
					: t(locale, 'account.oauth.status.invalidRequest');

	return (
		<div className="min-h-main-content text-foreground">
			<OAuthAuthorizePanel
				icon={authorizePanelIcons.error}
				subtitle={t(locale, 'account.oauth.errorFlowSubtitle')}
				tone="warning"
			>
				<OAuthAuthorizeNotice
					icon={authorizePanelIcons.error}
					tone="warning"
				>
					{message}
				</OAuthAuthorizeNotice>
			</OAuthAuthorizePanel>
		</div>
	);
}

async function OAuthAuthorizeLoginRequired({ locale }: { locale: TLocale }) {
	const account = await createOAuthAuthorizeLoggedOutAccountState(locale);
	return (
		<div className="min-h-main-content text-foreground">
			<AccountInitialStateHydrator data={account} />
			<OAuthAuthorizeAccountGate />
			<OAuthAuthorizeAccountContextRefresh initialUser={null} />
			<OAuthAuthorizePanel
				icon={authorizePanelIcons.login}
				subtitle={t(locale, 'account.oauth.loginRequiredSubtitle')}
			>
				<OAuthAuthorizeNotice>
					{t(locale, 'account.oauth.loginRequiredNotice')}
				</OAuthAuthorizeNotice>
				<OAuthAuthorizeAccountGateButton />
			</OAuthAuthorizePanel>
		</div>
	);
}

function OAuthAuthorizePasswordChangeRequired({ locale }: { locale: TLocale }) {
	return (
		<div className="min-h-main-content text-foreground">
			<OAuthAuthorizePanel
				icon={authorizePanelIcons.password}
				subtitle={t(locale, 'account.oauth.passwordChangeSubtitle')}
				tone="warning"
			>
				<OAuthAuthorizeNotice tone="warning">
					{t(locale, 'account.oauth.passwordChangeNotice')}
				</OAuthAuthorizeNotice>
				<OAuthAuthorizeAccountGateButton />
			</OAuthAuthorizePanel>
		</div>
	);
}

export default async function OAuthAuthorizePageContent({
	searchParams,
}: {
	searchParams: Promise<TOAuthAuthorizeSearchParams>;
}) {
	const resolvedSearchParams = await searchParams;
	const locale = await readRequestLocale();
	const status =
		typeof resolvedSearchParams['status'] === 'string'
			? resolvedSearchParams['status']
			: null;
	const initialData = await readOAuthAuthorizeInitialData(
		resolvedSearchParams,
		status,
		locale
	);

	if (initialData.kind === 'login-required') {
		return <OAuthAuthorizeLoginRequired locale={locale} />;
	}
	if (initialData.kind === 'feature-access-required') {
		return (
			<div className="min-h-main-content text-foreground">
				<AccountInitialStateHydrator data={initialData.account} />
				<OAuthAuthorizeAccountContextRefresh
					initialUser={initialData.account.user}
				/>
				<OAuthAuthorizeRenderedLocaleRefresh renderedLocale={locale} />
				<OAuthAuthorizePanel subtitle={initialData.clientName}>
					<FeatureAccessNotice
						{...(isOAuthAppFeatureModuleKey(initialData.moduleKey)
							? { featureName: initialData.clientName }
							: {})}
						moduleKey={initialData.moduleKey}
					/>
				</OAuthAuthorizePanel>
			</div>
		);
	}
	if (initialData.kind === 'message') {
		return (
			<OAuthAuthorizeMessage
				locale={locale}
				status={initialData.status}
			/>
		);
	}
	if (initialData.kind === 'password-change-required') {
		return (
			<>
				<AccountInitialStateHydrator data={initialData.account} />
				<OAuthAuthorizeAccountContextRefresh
					initialUser={initialData.account.user}
				/>
				<OAuthAuthorizePasswordChangeRequired locale={locale} />
			</>
		);
	}

	return (
		<div className="min-h-main-content text-foreground">
			<AccountInitialStateHydrator data={initialData.account} />
			<AccountOAuthGrantInitialDataHydrator
				data={initialData.oauthGrants}
			/>
			<OAuthAuthorizeAccountContextRefresh
				initialUser={initialData.account.user}
			/>
			<OAuthAuthorizeRenderedLocaleRefresh renderedLocale={locale} />
			<OAuthAuthorizePanel
				subtitle={t(locale, 'account.oauth.confirmSubtitle')}
			>
				<OAuthAuthorizeNotice>
					{translate(
						accountMessages,
						locale,
						'account.oauth.confirmNotice',
						{ client: initialData.clientName }
					)}
				</OAuthAuthorizeNotice>
				<OAuthAuthorizeDetailList>
					<OAuthAuthorizeDetailRow
						label={t(locale, 'account.oauth.detail.client')}
						value={initialData.clientName}
					/>
					<OAuthAuthorizeDetailRow
						label={t(locale, 'account.oauth.detail.account')}
						value={
							<>
								<span className="block">
									{t(
										locale,
										'account.oauth.accountLabel.user',
										{
											username:
												initialData.accountUsername,
										}
									)}
								</span>
								{initialData.accountNickname === null ? null : (
									<span className="block">
										{t(
											locale,
											'account.oauth.accountLabel.nickname',
											{
												nickname:
													initialData.accountNickname,
											}
										)}
									</span>
								)}
							</>
						}
					/>
				</OAuthAuthorizeDetailList>
				<OAuthAuthorizeControls
					authorizationRequest={initialData.authorizationRequest}
					expectedUserId={initialData.account.user.id}
				/>
			</OAuthAuthorizePanel>
		</div>
	);
}
