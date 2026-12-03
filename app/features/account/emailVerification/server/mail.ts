import type { TEmailVerificationSendErrorCategory } from '@/features/account/contracts';
import {
	EMAIL_VERIFICATION_MAIL_PROVIDER_MAP,
	type IMailDeliveryAdapter,
	type TMailDeliveryConfigurationResult,
	type TMailDeliveryResult,
} from '@/features/account/emailVerification/contracts';

import { checkIsRecord } from '@/shared/utilities/objects/checkIsRecord';

import { normalizeEmail } from './emailAddress';

const RECIPIENT_ERROR_CODES = new Set([
	'InvalidReceiver.NotFound',
	'InvalidReceiverName.Malformed',
	'InvalidToAddress',
	'InvalidToAddress.Spam',
]);
const CONFIG_ERROR_CODES = new Set([
	'InvalidIP.NotFound',
	'InvalidMailAddress.NotFound',
	'InvalidMailAddressDomain.Malformed',
	'InvalidMailAddressSendType.Malformed',
	'InvalidMailAddressStatus.Malformed',
]);
const REQUEST_ERROR_CODES = new Set([
	'Forbidden',
	'InvalidBody',
	'InvalidAccessKeyId.Inactive',
	'InvalidAccessKeyId.NotFound',
	'InvalidFromAlias.Malformed',
	'InvalidParameter',
	'InvalidParameterValue',
	'InvalidReplyAddress.Malformed',
	'InvalidReplyAddressAlias.Malformed',
	'InvalidSignature',
	'InvalidSubject.Malformed',
	'InvalidTimeStamp',
	'InvalidVersion',
	'MissingParameter',
	'NoPermission',
	'Signature',
	'SignatureDoesNotMatch',
	'UnauthorizedOperation',
]);
const POLICY_ERROR_CODES = new Set([
	'AccountStatusAbnormal',
	'DailyQuotaExceeded',
	'InvalidSendMail.Spam',
	'MonthlyQuotaExceeded',
	'Throttling',
	'Throttling.User',
]);
const POLICY_RATE_LIMIT_ERROR_CODES = new Set([
	'Throttling',
	'Throttling.User',
]);
const POLICY_QUOTA_ERROR_CODES = new Set([
	'DailyQuotaExceeded',
	'MonthlyQuotaExceeded',
]);
const TEMPORARY_ERROR_CODES = new Set(['InternalError', 'ServiceUnavailable']);
const NETWORK_ERROR_CODES = new Set([
	'EAI_AGAIN',
	'ECONNABORTED',
	'ECONNREFUSED',
	'ECONNRESET',
	'ENETUNREACH',
	'ETIMEDOUT',
]);
const LOCAL_HTTP_HOSTNAMES = new Set(['127.0.0.1', '::1', 'localhost']);
const ALIYUN_TAG_NAME_REGEXP = /^[A-Za-z0-9_-]{1,128}$/u;
const ALIYUN_CREDENTIAL_TIMEOUT_MS = 5 * 1000;
const ALIYUN_FROM_ALIAS_LENGTH_LIMIT_GRAPHEMES = 15;
const ALIYUN_ENGLISH_FROM_ALIAS = 'Account Center';
// eslint-disable-next-line compat/compat -- This server module runs on Node.js 24.
const graphemeSegmenter = new Intl.Segmenter(undefined, {
	granularity: 'grapheme',
});

interface IAliyunMailConfiguration {
	accountName: string;
	endpoint: string;
	protocol: string;
	regionId: string;
	tagName: string;
}

interface IAliyunCredentialClient {
	getCredential(): Promise<{
		accessKeyId?: string;
		accessKeySecret?: string;
	}>;
}

function getErrorRecord(error: unknown) {
	if (!Error.isError(error)) {
		return null;
	}

	return error as Error & {
		code?: unknown;
		data?: Record<string, unknown>;
		requestId?: unknown;
		retryAfter?: unknown;
		statusCode?: unknown;
	};
}

function getAliyunErrorCode(error: unknown) {
	const record = getErrorRecord(error);
	const dataCode = record?.data?.['Code'] ?? record?.data?.['code'];

	return typeof dataCode === 'string'
		? dataCode
		: typeof record?.code === 'string'
			? record.code
			: null;
}

function getAliyunRequestId(error: unknown) {
	const record = getErrorRecord(error);
	const requestId =
		record?.data?.['RequestId'] ??
		record?.data?.['requestId'] ??
		record?.requestId;

	return typeof requestId === 'string' && requestId !== '' ? requestId : null;
}

export function classifyEmailDeliveryError(
	error: unknown
): TMailDeliveryResult {
	const record = getErrorRecord(error);
	const errorCode = getAliyunErrorCode(error);
	const statusCode =
		typeof record?.statusCode === 'number' ? record.statusCode : null;
	const rawErrorCode = typeof record?.code === 'string' ? record.code : null;
	let category: TEmailVerificationSendErrorCategory;

	if (errorCode !== null && RECIPIENT_ERROR_CODES.has(errorCode)) {
		category = 'recipient';
	} else if (errorCode !== null && CONFIG_ERROR_CODES.has(errorCode)) {
		category = 'config';
	} else if (errorCode !== null && REQUEST_ERROR_CODES.has(errorCode)) {
		category = 'request';
	} else if (
		errorCode !== null &&
		POLICY_RATE_LIMIT_ERROR_CODES.has(errorCode)
	) {
		category = 'rateLimit';
	} else if (errorCode !== null && POLICY_QUOTA_ERROR_CODES.has(errorCode)) {
		category = 'quota';
	} else if (
		(errorCode !== null && POLICY_ERROR_CODES.has(errorCode)) ||
		statusCode === 429
	) {
		category = statusCode === 429 ? 'rateLimit' : 'policy';
	} else if (statusCode === 408) {
		category = 'temporary';
	} else if (statusCode !== null && statusCode >= 400 && statusCode < 500) {
		category = 'request';
	} else if (
		(errorCode !== null && TEMPORARY_ERROR_CODES.has(errorCode)) ||
		(rawErrorCode !== null && NETWORK_ERROR_CODES.has(rawErrorCode)) ||
		(statusCode !== null && statusCode >= 500)
	) {
		category = 'temporary';
	} else if (
		errorCode === null &&
		(record?.name === 'TimeoutError' ||
			record?.name === 'FetchError' ||
			record?.name === 'AbortError')
	) {
		category = 'temporary';
	} else {
		category = 'unknown';
	}

	const retryAfterValue =
		record?.retryAfter ??
		record?.data?.['retryAfter'] ??
		record?.data?.['RetryAfter'];
	const retryAfterSeconds =
		typeof retryAfterValue === 'number' &&
		Number.isFinite(retryAfterValue) &&
		retryAfterValue >= 0
			? Math.ceil(retryAfterValue)
			: null;

	return {
		category,
		errorCode,
		requestId: getAliyunRequestId(error),
		retryAfterSeconds,
		status: 'failed',
	};
}

function readResponseValue(
	body: Record<string, unknown>,
	camelCaseKey: string,
	pascalCaseKey: string
) {
	const value = body[camelCaseKey] ?? body[pascalCaseKey];
	return typeof value === 'string' && value !== '' ? value : null;
}

function readEnvironmentValue(value: string | undefined, fallback: string) {
	const trimmedValue = value?.trim();
	return trimmedValue === undefined || trimmedValue === ''
		? fallback
		: trimmedValue;
}

function countGraphemes(value: string) {
	return [...graphemeSegmenter.segment(value)].length;
}

function checkEndpointConfiguration(endpoint: string, protocol: string) {
	if (protocol !== 'http' && protocol !== 'https') {
		return false;
	}

	try {
		const url = new URL(`${protocol}://${endpoint}`);
		if (
			url.username !== '' ||
			url.password !== '' ||
			url.pathname !== '/' ||
			url.search !== '' ||
			url.hash !== ''
		) {
			return false;
		}
		if (protocol === 'https') {
			return true;
		}
		const hostname = url.hostname.replaceAll(/^\[|\]$/gu, '').toLowerCase();
		return LOCAL_HTTP_HOSTNAMES.has(hostname);
	} catch {
		return false;
	}
}

function readAliyunMailConfiguration():
	| { configuration: IAliyunMailConfiguration; status: 'ok' }
	| { errorCode: string; status: 'error' } {
	const accountName = readEnvironmentValue(
		process.env.ALIYUN_DM_ACCOUNT_NAME,
		''
	);
	const endpoint = readEnvironmentValue(
		process.env.ALIYUN_DM_ENDPOINT,
		'dm.aliyuncs.com'
	);
	const protocol = readEnvironmentValue(
		process.env.ALIYUN_DM_PROTOCOL,
		'https'
	);
	const regionId = readEnvironmentValue(
		process.env.ALIYUN_DM_REGION_ID,
		'cn-hangzhou'
	);
	const tagName = readEnvironmentValue(process.env.ALIYUN_DM_TAG_NAME, '');

	if (accountName === '') {
		return { errorCode: 'missing-account-name', status: 'error' };
	}
	if (normalizeEmail(accountName) === null) {
		return { errorCode: 'invalid-account-name', status: 'error' };
	}
	if (tagName !== '' && !ALIYUN_TAG_NAME_REGEXP.test(tagName)) {
		return { errorCode: 'invalid-tag-name', status: 'error' };
	}
	if (!checkEndpointConfiguration(endpoint, protocol)) {
		return { errorCode: 'invalid-endpoint', status: 'error' };
	}

	return {
		configuration: { accountName, endpoint, protocol, regionId, tagName },
		status: 'ok',
	};
}

function withCredentialTimeout<T>(promise: Promise<T>) {
	return new Promise<T>((resolve, reject) => {
		const timeoutId = setTimeout(() => {
			reject(new Error('credential-timeout'));
		}, ALIYUN_CREDENTIAL_TIMEOUT_MS);

		void promise.then(
			(value) => {
				clearTimeout(timeoutId);
				resolve(value);
			},
			(error: unknown) => {
				clearTimeout(timeoutId);
				reject(
					Error.isError(error)
						? error
						: new Error('credential-resolution-failed', {
								cause: error,
							})
				);
			}
		);
	});
}

function createConfigurationFailure(errorCode: string): TMailDeliveryResult {
	return {
		category: 'config',
		errorCode,
		requestId: null,
		retryAfterSeconds: null,
		status: 'failed',
	};
}

export function createAliyunMailDeliveryAdapter(): IMailDeliveryAdapter {
	let credentialClientPromise: Promise<IAliyunCredentialClient> | null = null;
	let configurationCheckPromise: Promise<TMailDeliveryConfigurationResult> | null =
		null;
	let isConfigurationReady = false;

	const getCredentialClient = () => {
		credentialClientPromise ??= import('@alicloud/credentials').then(
			({ default: Credential }) => new Credential()
		);
		return credentialClientPromise;
	};
	const checkConfiguration = () => {
		if (isConfigurationReady) {
			return Promise.resolve<TMailDeliveryConfigurationResult>({
				status: 'ready',
			});
		}
		if (configurationCheckPromise !== null) {
			return configurationCheckPromise;
		}

		configurationCheckPromise = (async () => {
			const configurationResult = readAliyunMailConfiguration();
			if (configurationResult.status === 'error') {
				return configurationResult;
			}

			try {
				const credential = await getCredentialClient();
				const credentialModel = await withCredentialTimeout(
					credential.getCredential()
				);
				if (
					typeof credentialModel.accessKeyId !== 'string' ||
					credentialModel.accessKeyId === '' ||
					typeof credentialModel.accessKeySecret !== 'string' ||
					credentialModel.accessKeySecret === ''
				) {
					throw new Error('credential-unavailable');
				}
				isConfigurationReady = true;
				return { status: 'ready' as const };
			} catch {
				credentialClientPromise = null;
				return {
					errorCode: 'credential-unavailable',
					status: 'error' as const,
				};
			}
		})().finally(() => {
			configurationCheckPromise = null;
		});
		return configurationCheckPromise;
	};

	return {
		checkConfiguration,
		provider: EMAIL_VERIFICATION_MAIL_PROVIDER_MAP.aliyun,
		async send(input) {
			const { fromName, htmlBody, locale, subject, toAddress } = input;
			const fromAlias =
				locale === 'en' &&
				countGraphemes(fromName) >=
					ALIYUN_FROM_ALIAS_LENGTH_LIMIT_GRAPHEMES
					? ALIYUN_ENGLISH_FROM_ALIAS
					: fromName;
			if (
				fromAlias.length === 0 ||
				countGraphemes(fromAlias) >=
					ALIYUN_FROM_ALIAS_LENGTH_LIMIT_GRAPHEMES
			) {
				return createConfigurationFailure('invalid-from-name');
			}
			const configurationResult = readAliyunMailConfiguration();
			if (configurationResult.status === 'error') {
				return createConfigurationFailure(
					configurationResult.errorCode
				);
			}
			const configurationCheck = await checkConfiguration();
			if (configurationCheck.status === 'error') {
				return createConfigurationFailure(configurationCheck.errorCode);
			}
			const { accountName, endpoint, protocol, regionId, tagName } =
				configurationResult.configuration;

			try {
				const [openApiModule, teaUtilModule] = await Promise.all([
					import('@alicloud/openapi-client'),
					import('@alicloud/tea-util'),
				]);
				const {
					Config,
					OpenApiRequest,
					default: OpenApiClient,
				} = openApiModule;
				const { RuntimeOptions } = teaUtilModule;
				const credential = await getCredentialClient();
				const config = new Config({
					connectTimeout: 10_000,
					credential,
					endpoint,
					protocol,
					readTimeout: 15_000,
					regionId,
				});
				const client = new OpenApiClient(config);
				const rawResponse: unknown = await client.doRPCRequest(
					'SingleSendMail',
					'2015-11-23',
					protocol,
					'POST',
					'AK',
					'json',
					new OpenApiRequest({
						query: {
							AccountName: accountName,
							AddressType: '1',
							FromAlias: fromAlias,
							HtmlBody: htmlBody,
							ReplyToAddress: 'true',
							Subject: subject,
							...(tagName === ''
								? {}
								: { ClickTrace: '1', TagName: tagName }),
							ToAddress: toAddress,
							UnSubscribeLinkType: 'disabled',
						},
					}),
					// The class identity is unavailable through a dynamic import.
					// eslint-disable-next-line @typescript-eslint/no-unsafe-class-instance-assignment
					new RuntimeOptions({})
				);
				if (!checkIsRecord(rawResponse)) {
					return {
						category: 'unknown',
						errorCode: 'malformed-response',
						requestId: null,
						retryAfterSeconds: null,
						status: 'failed',
					};
				}
				let body: Record<string, unknown> = rawResponse;
				const responseBody = rawResponse['body'];
				if (typeof responseBody === 'object' && responseBody !== null) {
					body = responseBody as Record<string, unknown>;
				} else if (typeof responseBody === 'string') {
					try {
						const parsedBody: unknown = JSON.parse(responseBody);
						if (
							typeof parsedBody === 'object' &&
							parsedBody !== null
						) {
							body = parsedBody as Record<string, unknown>;
						}
					} catch {
						return {
							category: 'unknown',
							errorCode: 'malformed-response',
							requestId: null,
							retryAfterSeconds: null,
							status: 'failed',
						};
					}
				}
				const requestId = readResponseValue(
					body,
					'requestId',
					'RequestId'
				);
				if (requestId === null) {
					return {
						category: 'unknown',
						errorCode: 'malformed-response',
						requestId: null,
						retryAfterSeconds: null,
						status: 'failed',
					};
				}

				return {
					providerEventId: readResponseValue(body, 'envId', 'EnvId'),
					requestId,
					status: 'succeeded',
				};
			} catch (error) {
				return classifyEmailDeliveryError(error);
			}
		},
	};
}
