import {
	EMAIL_VERIFICATION_MAIL_PROVIDER_MAP,
	type IMailDeliveryAdapter,
} from '@/features/account/emailVerification/contracts';
import { createAliyunMailDeliveryAdapter } from '@/features/account/emailVerification/server/mail';

function createUnsupportedProviderAdapter(): IMailDeliveryAdapter {
	return {
		checkConfiguration() {
			return Promise.resolve({
				errorCode: 'unsupported-mail-provider',
				status: 'error',
			});
		},
		provider: 'unsupported',
		send() {
			return Promise.resolve({
				category: 'config',
				errorCode: 'unsupported-mail-provider',
				requestId: null,
				retryAfterSeconds: null,
				status: 'failed',
			});
		},
	};
}

export function createMailDeliveryAdapter(): IMailDeliveryAdapter {
	const configuredProvider =
		process.env.EMAIL_VERIFICATION_MAIL_PROVIDER?.trim() ?? '';
	const provider =
		configuredProvider === ''
			? EMAIL_VERIFICATION_MAIL_PROVIDER_MAP.aliyun
			: configuredProvider;

	switch (provider) {
		case EMAIL_VERIFICATION_MAIL_PROVIDER_MAP.aliyun:
			return createAliyunMailDeliveryAdapter();
		default:
			return createUnsupportedProviderAdapter();
	}
}
