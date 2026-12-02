// Development-only TypeScript HTTP endpoint for Alibaba Cloud Direct Mail.
import {
	type IncomingMessage,
	type ServerResponse,
	createServer,
} from 'node:http';

interface IMockMailMessage {
	htmlBody: string | null;
	id: string;
	parameters: Record<string, string>;
	receivedAt: string;
	subject: string | null;
	toAddress: string | null;
	verificationUrl: string | null;
}

type TMockMailMode =
	'empty' | 'error' | 'malformed' | 'network-reset' | 'success';

interface IMockMailBehavior {
	delayMs: number;
	errorCode: string;
	message: string;
	mode: TMockMailMode;
	retryAfterSeconds: number | null;
	statusCode: number;
}

const HOST = '127.0.0.1';
const DEFAULT_PORT = 3101;
const MAX_MESSAGES = 100;
// eslint-disable-next-line compat/compat -- This development script runs on Node.js 24.
const graphemeSegmenter = new Intl.Segmenter(undefined, {
	granularity: 'grapheme',
});
const DEFAULT_BEHAVIOR: IMockMailBehavior = {
	delayMs: 0,
	errorCode: 'UnexpectedProviderError',
	message: 'Mock Direct Mail error',
	mode: 'success',
	retryAfterSeconds: null,
	statusCode: 400,
};
const REQUIRED_ALIYUN_PARAMETERS = [
	'AccessKeyId',
	'AccountName',
	'Action',
	'AddressType',
	'ReplyToAddress',
	'Signature',
	'SignatureMethod',
	'SignatureNonce',
	'SignatureVersion',
	'Subject',
	'Timestamp',
	'ToAddress',
	'Version',
] as const;
const ALLOWED_ALIYUN_PARAMETERS = new Set<string>([
	...REQUIRED_ALIYUN_PARAMETERS,
	'Attachments',
	'BccAddress',
	'ClickTrace',
	'CreateTag',
	'DomainAuth',
	'Format',
	'FromAlias',
	'Headers',
	'HtmlBody',
	'IpPoolId',
	'RegionId',
	'ReplyAddress',
	'ReplyAddressAlias',
	'SecurityToken',
	'TagName',
	'Template',
	'TextBody',
	'UnSubscribeFilterLevel',
	'UnSubscribeLinkType',
]);
const ALLOWED_ADDRESS_TYPE_VALUES = new Set(['0', '1']);
const ALLOWED_REPLY_TO_ADDRESS_VALUES = new Set(['false', 'true']);
const ALLOWED_SIGNATURE_METHOD_VALUES = new Set(['HMAC-SHA1']);
const ALLOWED_SIGNATURE_VERSION_VALUES = new Set(['1.0']);
const ALLOWED_UN_SUBSCRIBE_LINK_TYPE_VALUES = new Set([
	'default',
	'disabled',
	'en-us',
	'zh-cn',
]);
const ALLOWED_VERSION_VALUES = new Set(['2015-11-23']);
const ALLOWED_ACTION_VALUES = new Set(['SingleSendMail']);
const corsHeaders = {
	'access-control-allow-headers': 'content-type',
	'access-control-allow-methods': 'DELETE, GET, POST, OPTIONS',
	'access-control-allow-origin': '*',
};

function readPort(value: string | undefined) {
	const trimmedValue = value?.trim();
	if (trimmedValue === undefined || trimmedValue === '') {
		return DEFAULT_PORT;
	}
	const port = Number.parseInt(trimmedValue, 10);
	return Number.isSafeInteger(port) && port > 0 && port <= 65_535
		? port
		: DEFAULT_PORT;
}

function writeJson(
	response: ServerResponse,
	status: number,
	body: unknown,
	headers: Record<string, string> = {}
) {
	response.writeHead(status, {
		...corsHeaders,
		'content-type': 'application/json; charset=utf-8',
		...headers,
	});
	response.end(JSON.stringify(body));
}

function readRequestBody(request: IncomingMessage): Promise<string> {
	return new Promise((resolve, reject) => {
		const chunks: Buffer[] = [];
		request.on('data', (chunk) => {
			chunks.push(
				Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk))
			);
		});
		request.on('end', () => {
			resolve(Buffer.concat(chunks).toString('utf8'));
		});
		request.on('error', reject);
	});
}

function countGraphemes(value: string) {
	return [...graphemeSegmenter.segment(value)].length;
}

function validateAliyunSingleSendMailRequest(parameters: URLSearchParams) {
	for (const parameterName of REQUIRED_ALIYUN_PARAMETERS) {
		const value = parameters.get(parameterName);
		if (value === null || value.trim() === '') {
			return {
				code: 'MissingParameter',
				message: `The input parameter ${parameterName} is required.`,
			};
		}
	}

	const requiredParameterValues = [
		['Action', ALLOWED_ACTION_VALUES],
		['AddressType', ALLOWED_ADDRESS_TYPE_VALUES],
		['ReplyToAddress', ALLOWED_REPLY_TO_ADDRESS_VALUES],
		['SignatureMethod', ALLOWED_SIGNATURE_METHOD_VALUES],
		['SignatureVersion', ALLOWED_SIGNATURE_VERSION_VALUES],
		['Version', ALLOWED_VERSION_VALUES],
	] as const;
	for (const [parameterName, allowedValues] of requiredParameterValues) {
		const value = parameters.get(parameterName);
		if (value === null || !allowedValues.has(value)) {
			return {
				code: 'InvalidParameter',
				message: `The parameter ${parameterName} has an invalid value.`,
			};
		}
	}
	const format = parameters.get('Format');
	if (
		format !== null &&
		format.toLowerCase() !== 'json' &&
		format.toLowerCase() !== 'xml'
	) {
		return {
			code: 'InvalidParameter',
			message: 'The parameter Format must be JSON or XML.',
		};
	}
	if (
		!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/u.test(
			parameters.get('Timestamp') ?? ''
		)
	) {
		return {
			code: 'InvalidParameter',
			message: 'The parameter Timestamp must use UTC ISO 8601 format.',
		};
	}
	const htmlBody = parameters.get('HtmlBody');
	const textBody = parameters.get('TextBody');
	if (
		(htmlBody === null || htmlBody.trim() === '') &&
		(textBody === null || textBody.trim() === '')
	) {
		return {
			code: 'MissingParameter',
			message:
				'One of the input parameters HtmlBody or TextBody is required.',
		};
	}
	const clickTrace = parameters.get('ClickTrace');
	if (clickTrace !== null && clickTrace !== '0' && clickTrace !== '1') {
		return {
			code: 'InvalidParameter',
			message: 'The parameter ClickTrace must be 0 or 1.',
		};
	}
	const tagName = parameters.get('TagName');
	if (tagName !== null && !/^[A-Za-z0-9_-]{1,128}$/u.test(tagName)) {
		return {
			code: 'InvalidParameter',
			message: 'The parameter TagName has an invalid format.',
		};
	}
	if (clickTrace === '1' && tagName === null) {
		return {
			code: 'MissingParameter',
			message: 'TagName is required when ClickTrace is 1.',
		};
	}
	const unSubscribeLinkType = parameters.get('UnSubscribeLinkType');
	if (
		unSubscribeLinkType !== null &&
		!ALLOWED_UN_SUBSCRIBE_LINK_TYPE_VALUES.has(unSubscribeLinkType)
	) {
		return {
			code: 'InvalidParameter',
			message: 'The parameter UnSubscribeLinkType has an invalid value.',
		};
	}
	if ((parameters.get('Subject')?.length ?? 0) > 256) {
		return {
			code: 'InvalidParameter',
			message: 'The parameter Subject is too long.',
		};
	}
	const fromAlias = parameters.get('FromAlias');
	if (
		fromAlias !== null &&
		(fromAlias.trim() === '' || countGraphemes(fromAlias) >= 15)
	) {
		return {
			code: 'InvalidParameter',
			message: 'The parameter FromAlias is too long.',
		};
	}
	for (const parameterName of parameters.keys()) {
		if (!ALLOWED_ALIYUN_PARAMETERS.has(parameterName)) {
			return {
				code: 'InvalidParameter',
				message: `The parameter ${parameterName} is not supported by this mock.`,
			};
		}
	}

	return null;
}

function extractVerificationUrl(htmlBody: string | null) {
	const match = /href="([^"]+)"/u.exec(htmlBody ?? '');
	return match?.[1]?.replaceAll('&amp;', '&') ?? null;
}

function createMessageSummaries(messages: ReadonlyArray<IMockMailMessage>) {
	return messages.map((message) => ({
		htmlBody: message.htmlBody,
		id: message.id,
		receivedAt: message.receivedAt,
		subject: message.subject,
		toAddress: message.toAddress,
		verificationUrl: message.verificationUrl,
	}));
}

const port = readPort(process.env['EMAIL_VERIFICATION_MOCK_MAIL_PORT']);
const messages: IMockMailMessage[] = [];
let messageSequence = 0;
let behavior: IMockMailBehavior = { ...DEFAULT_BEHAVIOR };

function readNonNegativeInteger(value: unknown, fallback: number) {
	return typeof value === 'number' &&
		Number.isSafeInteger(value) &&
		value >= 0
		? value
		: fallback;
}

function readBehavior(value: unknown): IMockMailBehavior | null {
	if (typeof value !== 'object' || value === null) {
		return null;
	}
	const record = value as Record<string, unknown>;
	const { mode } = record;
	if (
		mode !== 'success' &&
		mode !== 'error' &&
		mode !== 'malformed' &&
		mode !== 'empty' &&
		mode !== 'network-reset'
	) {
		return null;
	}
	const statusCode = readNonNegativeInteger(
		record['statusCode'],
		DEFAULT_BEHAVIOR.statusCode
	);
	const retryAfterSeconds =
		record['retryAfterSeconds'] === null ||
		record['retryAfterSeconds'] === undefined
			? null
			: readNonNegativeInteger(record['retryAfterSeconds'], 0);

	return {
		delayMs: Math.min(readNonNegativeInteger(record['delayMs'], 0), 30_000),
		errorCode:
			typeof record['errorCode'] === 'string' &&
			record['errorCode'] !== ''
				? record['errorCode']
				: DEFAULT_BEHAVIOR.errorCode,
		message:
			typeof record['message'] === 'string' && record['message'] !== ''
				? record['message']
				: DEFAULT_BEHAVIOR.message,
		mode,
		retryAfterSeconds,
		statusCode:
			statusCode >= 100 && statusCode <= 599
				? statusCode
				: DEFAULT_BEHAVIOR.statusCode,
	};
}

function delay(delayMs: number) {
	return new Promise<void>((resolvePromise) => {
		if (delayMs === 0) {
			resolvePromise();
			return;
		}
		setTimeout(resolvePromise, delayMs);
	});
}

async function handleRequest(
	request: IncomingMessage,
	response: ServerResponse
): Promise<void> {
	try {
		const requestUrl = new URL(
			request.url ?? '/',
			`http://${HOST}:${port}`
		);
		const { pathname, searchParams } = requestUrl;

		if (request.method === 'OPTIONS') {
			response.writeHead(204, corsHeaders);
			response.end();
			return;
		}
		if (request.method === 'GET' && pathname === '/health') {
			writeJson(response, 200, {
				behavior,
				messageCount: messages.length,
				status: 'ok',
			});
			return;
		}
		if (request.method === 'GET' && pathname === '/control') {
			writeJson(response, 200, behavior);
			return;
		}
		if (request.method === 'POST' && pathname === '/control') {
			let requestBody: unknown;
			try {
				requestBody = JSON.parse(await readRequestBody(request));
			} catch {
				writeJson(response, 400, { message: 'invalid-json' });
				return;
			}
			const nextBehavior = readBehavior(requestBody);
			if (nextBehavior === null) {
				writeJson(response, 400, { message: 'invalid-behavior' });
				return;
			}
			behavior = nextBehavior;
			writeJson(response, 200, behavior);
			return;
		}
		if (request.method === 'DELETE' && pathname === '/control') {
			behavior = { ...DEFAULT_BEHAVIOR };
			writeJson(response, 200, behavior);
			return;
		}
		if (request.method === 'GET' && pathname === '/messages') {
			writeJson(response, 200, {
				messages: createMessageSummaries(messages),
			});
			return;
		}
		if (request.method === 'DELETE' && pathname === '/messages') {
			messages.length = 0;
			writeJson(response, 200, { status: 'ok' });
			return;
		}
		if (
			request.method === 'GET' &&
			pathname === '/messages/latest/verification-url'
		) {
			const latestMessage = messages.at(-1);
			if (latestMessage === undefined) {
				writeJson(response, 404, { message: 'no-messages' });
				return;
			}
			writeJson(response, 200, {
				id: latestMessage.id,
				verificationUrl: latestMessage.verificationUrl,
			});
			return;
		}
		if (request.method === 'GET' && pathname === '/messages/latest') {
			const latestMessage = messages.at(-1);
			writeJson(
				response,
				latestMessage === undefined ? 404 : 200,
				latestMessage ?? { message: 'no-messages' }
			);
			return;
		}
		if (request.method === 'GET' && pathname.startsWith('/messages/')) {
			const id = decodeURIComponent(pathname.slice('/messages/'.length));
			const message = messages.find((candidate) => candidate.id === id);
			writeJson(
				response,
				message === undefined ? 404 : 200,
				message ?? { message: 'message-not-found' }
			);
			return;
		}
		if (request.method === 'POST' && pathname === '/') {
			const requestBody = await readRequestBody(request);
			const parameters = new URLSearchParams(searchParams);
			for (const [key, value] of new URLSearchParams(requestBody)) {
				parameters.set(key, value);
			}
			const validationError =
				validateAliyunSingleSendMailRequest(parameters);
			if (validationError !== null) {
				writeJson(response, 400, {
					Code: validationError.code,
					Message: validationError.message,
					RequestId: 'mock-validation-request',
				});
				return;
			}
			await delay(behavior.delayMs);
			if (behavior.mode === 'network-reset') {
				request.socket.destroy();
				return;
			}
			if (behavior.mode === 'malformed') {
				response.writeHead(200, {
					...corsHeaders,
					'content-type': 'text/plain; charset=utf-8',
				});
				response.end('malformed-response');
				return;
			}
			if (behavior.mode === 'empty') {
				writeJson(response, 200, {});
				return;
			}
			if (behavior.mode === 'error') {
				writeJson(
					response,
					behavior.statusCode,
					{
						Code: behavior.errorCode,
						Message: behavior.message,
						RequestId: 'mock-error-request',
					},
					behavior.retryAfterSeconds === null
						? {}
						: { 'retry-after': String(behavior.retryAfterSeconds) }
				);
				return;
			}
			messageSequence += 1;
			const htmlBody = parameters.get('HtmlBody');
			const message = {
				htmlBody,
				id: `email-${messageSequence}`,
				parameters: Object.fromEntries(parameters),
				receivedAt: new Date().toISOString(),
				subject: parameters.get('Subject'),
				toAddress: parameters.get('ToAddress'),
				verificationUrl: extractVerificationUrl(htmlBody),
			};
			messages.push(message);
			if (messages.length > MAX_MESSAGES) {
				messages.splice(0, messages.length - MAX_MESSAGES);
			}
			writeJson(response, 200, {
				EnvId: `mock-env-${message.id}`,
				RequestId: `mock-request-${message.id}`,
			});
			return;
		}

		writeJson(response, 404, { message: 'not-found' });
	} catch (error) {
		console.error('Mock mail server request failed.', error);
		writeJson(response, 500, { message: 'mock-mail-server-error' });
	}
}

const server = createServer((request, response) => {
	void handleRequest(request, response);
});

server.listen(port, HOST, () => {
	console.log(`Email verification mock mail server: http://${HOST}:${port}`);
	console.log(`Inspect captured messages: http://${HOST}:${port}/messages`);
});

function shutdown() {
	server.close(() => {
		process.exitCode = 0;
	});
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
