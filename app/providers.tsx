'use client';

import { HeroUIProvider } from '@heroui/system';
import { compareVersions } from 'compare-versions';
import { useRouter } from 'next/navigation';
import { type PropsWithChildren, useEffect } from 'react';
import { ProgressBar, ProgressBarProvider } from 'react-transition-progress';

import { useReducedMotion } from './design/ui/hooks/useReducedMotion';
import { accountGate } from './features/account/client/accountGate';
import AccountInitialStateHydrator from './features/account/client/components/AccountInitialStateHydrator';
import AccountOAuthGrantInitialDataHydrator from './features/account/client/components/AccountOAuthGrantInitialDataHydrator';
import AccountSessionInitialDataHydrator from './features/account/client/components/AccountSessionInitialDataHydrator';
import AccountWebauthnInitialDataHydrator from './features/account/client/components/AccountWebauthnInitialDataHydrator';
import {
	AccountFeatureModals,
	startAccountFeatureClients,
} from './features/account/client/featureClient';
import { workspaceStore } from './features/account/client/workspace/workspaceStore';
import type {
	IAccountOAuthGrantInitialData,
	IAccountSessionInitialData,
	IAccountWebauthnInitialData,
	TAccountMeResponse,
} from './features/account/contracts';
import { startAnalyticsClient } from './features/analytics/client';
import CompatibleBrowser from './features/appShell/client/CompatibleBrowser';
import { startCatalogLocalizationClient } from './features/catalog/shared/client/localization/catalogLocalizationRuntime';
import DonationModal from './features/donations/client/DonationModal';
import DonationNudge from './features/donations/client/components/DonationNudge';
import { LoginGateSessionBootstrap } from './features/loginGate/client/session/loginGateSessionRuntime';
import { OverlayCoordinatorHost } from './features/overlays/client';
import DesignPreferencesConnector from './features/preferences/client/designPreferencesConnector';
import ScrollPerformanceNudge from './features/preferences/client/performance/ScrollPerformanceNudge';
import {
	SMOOTH_SCROLL_SCRIPT_URL,
	setSmoothScrollEnabled,
} from './features/preferences/client/smoothScrollRuntime';
import { startPreferencesClient } from './features/preferences/client/startPreferencesClient';
import {
	globalSettingKeyDisableAnimations,
	globalSettingKeyIsHighAppearance,
	globalStore,
} from './features/preferences/client/state/globalPersistenceStore';
import {
	startLocaleClient,
	useHydratedLocale,
} from './features/preferences/client/state/localeRuntime';
import PwaInstallClient from './features/pwa/client/PwaInstallClient';
import { startRecommendationClient } from './features/recommendations/client';
import SiteStatusProvider from './features/siteStatus/client/SiteStatusProvider';
import SpecialGuestTutorial from './features/tutorials/specialGuest/client/SpecialGuestTutorial';
import { type TLocale } from './shared/i18n/locale';
import { I18nProvider } from './shared/i18n/useI18n';
import { SITE_METADATA } from './shared/site/metadata';

const { version } = SITE_METADATA;

interface IProps {
	accountInitialData: IAccountInitialData | null;
	locale: TLocale;
	passwordResetEnabled: boolean;
	routeLocale: TLocale | null;
}

interface IAccountInitialData {
	account: TAccountMeResponse;
	oauthGrants: IAccountOAuthGrantInitialData | null;
	sessions: IAccountSessionInitialData | null;
	webauthn: IAccountWebauthnInitialData | null;
}

function AccountInitialDataHydrators({
	data,
}: {
	data: IAccountInitialData | null;
}) {
	const {
		account = null,
		oauthGrants = null,
		sessions = null,
		webauthn = null,
	} = data ?? {};

	return (
		<>
			<AccountInitialStateHydrator data={account} />
			<AccountOAuthGrantInitialDataHydrator data={oauthGrants} />
			<AccountSessionInitialDataHydrator data={sessions} />
			<AccountWebauthnInitialDataHydrator data={webauthn} />
		</>
	);
}

function AppUiProvider({
	children,
	locale,
}: PropsWithChildren<{ locale: TLocale }>) {
	const router = useRouter();
	const isReducedMotion = useReducedMotion();

	return (
		<HeroUIProvider
			disableAnimation={isReducedMotion}
			locale={locale}
			navigate={router.push}
			skipFramerMotionAnimations={false}
		>
			<ProgressBarProvider>{children}</ProgressBarProvider>
		</HeroUIProvider>
	);
}

function ProviderStack({
	children,
	initialLocale,
	routeLocale,
}: PropsWithChildren<{ initialLocale: TLocale; routeLocale: TLocale | null }>) {
	const locale = useHydratedLocale(initialLocale, routeLocale);

	return (
		<>
			<LoginGateSessionBootstrap />
			<SiteStatusProvider>
				<DesignPreferencesConnector>
					<I18nProvider locale={locale}>
						<AppUiProvider locale={locale}>
							{children}
						</AppUiProvider>
					</I18nProvider>
				</DesignPreferencesConnector>
			</SiteStatusProvider>
		</>
	);
}

export default function Providers({
	accountInitialData,
	children,
	locale,
	passwordResetEnabled,
	routeLocale,
}: PropsWithChildren<IProps>) {
	const isWorkspaceReady = workspaceStore.isReady.use();
	const isAuthReconciled = workspaceStore.isAuthReconciled.use();
	const canShowWorkspace = isWorkspaceReady && isAuthReconciled;

	const shouldSkipInitialAccountBootstrap = accountInitialData !== null;

	useEffect(() => {
		const stopAnalyticsClient = startAnalyticsClient();
		const stopPreferencesClient = startPreferencesClient();
		const stopLocaleClient = startLocaleClient(routeLocale);
		const stopCatalogLocalizationClient =
			startCatalogLocalizationClient(routeLocale);

		// If the saved version is not set or outdated, initialize it with the current version.
		// When an outdated version is detected, the current tab will update the saved version in local storage.
		// Other tabs will monitor changes in the saved version and reload the page as needed.
		const savedVersion = globalStore.persistence.version.get();
		if (
			savedVersion === null ||
			compareVersions(version, savedVersion) === 1
		) {
			globalStore.persistence.version.set(version);
		}

		const stopAccountFeatureClients = startAccountFeatureClients({
			skipInitialBootstrap: shouldSkipInitialAccountBootstrap,
		});
		const stopRecommendationClient = startRecommendationClient({
			accountGate,
		});

		return () => {
			stopRecommendationClient();
			stopAccountFeatureClients();
			stopCatalogLocalizationClient();
			stopLocaleClient();
			stopPreferencesClient();
			stopAnalyticsClient();
		};
	}, [routeLocale, shouldSkipInitialAccountBootstrap]);

	return (
		<ProviderStack initialLocale={locale} routeLocale={routeLocale}>
			<AccountInitialDataHydrators data={accountInitialData} />
			<CompatibleBrowser />
			<OverlayCoordinatorHost />
			{children}
			<ProgressBar className="fixed top-0 z-60 h-1 rounded-2xl bg-primary dark:lg:h-0.5" />
			<AccountFeatureModals passwordResetEnabled={passwordResetEnabled} />
			{canShowWorkspace && (
				<>
					<SpecialGuestTutorial />
					<DonationModal />
					<DonationNudge />
					<PwaInstallClient />
					<ScrollPerformanceNudge />
				</>
			)}
		</ProviderStack>
	);
}

const script = (
	animationSettingKey: string,
	appearanceSettingKey: string,
	updateSmoothScroll: typeof setSmoothScrollEnabled,
	smoothScrollScriptUrl: string
) => {
	let isEnabled = true;
	try {
		if (localStorage.getItem(animationSettingKey) === '1') {
			document.documentElement.dataset['animationsDisabled'] = '';
		}
		const storedValue = localStorage.getItem(appearanceSettingKey);
		isEnabled = storedValue === null || storedValue === '1';
	} catch (error) {
		// Browsers can block local storage. Keep the binding for older browsers.
		void error;
	}
	if (isEnabled) {
		document.body.classList.add('bg-blend-mystia-pseudo');
		updateSmoothScroll(true, smoothScrollScriptUrl);
	}
};

export function AddHighAppearance() {
	const animationSettingKey = JSON.stringify(
		globalSettingKeyDisableAnimations
	);
	const appearanceSettingKey = JSON.stringify(
		globalSettingKeyIsHighAppearance
	);
	const scriptUrl = JSON.stringify(SMOOTH_SCROLL_SCRIPT_URL).replaceAll(
		'<',
		String.raw`\u003c`
	);

	return (
		<script
			suppressHydrationWarning
			dangerouslySetInnerHTML={{
				__html: `(${script.toString()})(${animationSettingKey}, ${appearanceSettingKey}, ${setSmoothScrollEnabled.toString()}, ${scriptUrl})`,
			}}
		/>
	);
}
