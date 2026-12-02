declare global {
	const __SEO_CONTENT_DATES__: string | undefined;
	const __SITE_STATUS_BUILD_OPERATION_ID__: string | null | undefined;

	namespace NodeJS {
		interface ProcessEnv {
			ADMIN_PASSWORD?: string;
			ADMIN_USER_IDS?: string;
			ADMIN_USERNAME?: string;

			ALIYUN_DM_ACCOUNT_NAME?: string;
			ALIYUN_DM_ENDPOINT?: string;
			ALIYUN_DM_PROTOCOL?: string;
			ALIYUN_DM_REGION_ID?: string;
			ALIYUN_DM_TAG_NAME?: string;
			EMAIL_VERIFICATION_MAIL_PROVIDER?: string;

			ANALYTICS_API_ENDPOINT?: string;
			ANALYTICS_API_URL?: string;
			ANALYTICS_SCRIPT_URL?: string;
			ANALYTICS_SITE_ID?: string;
			ANALYTICS_TOKEN?: string;

			BASE_URL?: string;
			CDN_URL?: string;
			SHORT_LINK_URL?: string;

			ICP_FILING?: string;

			ALLOW_INSECURE_COOKIES?: string;
			APP_SECRET?: string;
			OFFLINE?: string;
			SELF_HOSTED?: string;
			SKIP_LINT?: string;
			SQLITE_DATABASE_PATH?: string;
			TRUST_PROXY?: string;

			VERCEL?: string;
			VERCEL_ENV?: NodeJS.ProcessEnv['NODE_ENV'];
			VERCEL_GIT_COMMIT_SHA?: string;

			DISPATCH_SECRET?: string;

			ACCOUNT_COOKIE_DOMAIN?: string;
			SERVICE_ALLOWED_ORIGINS?: string;
			SERVICE_API_ORIGIN?: string;
			WEBAUTHN_RP_ID?: string;
		}
	}

	// eslint-disable-next-line vars-on-top
	var _paq: unknown[] | undefined;

	interface IPwaDeferredInstallPromptUserChoice {
		outcome: 'accepted' | 'dismissed';
	}

	interface IPwaDeferredInstallPromptEvent extends Event {
		prompt(): Promise<IPwaDeferredInstallPromptUserChoice> | undefined;
		readonly userChoice?: Promise<IPwaDeferredInstallPromptUserChoice>;
	}

	// eslint-disable-next-line vars-on-top
	var __pwaDeferredInstallPrompt: IPwaDeferredInstallPromptEvent | undefined;
}

export {};
