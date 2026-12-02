import { promises as dnsPromises } from 'node:dns';

import {
	EMAIL_VERIFICATION_DNS_NEGATIVE_TTL_MS,
	EMAIL_VERIFICATION_DNS_POSITIVE_TTL_MS,
	type IDnsResolver,
	type TDnsCheckResult,
} from '@/features/account/emailVerification/contracts';

interface IDnsCacheEntry {
	expiresAt: number;
	result: TDnsCheckResult;
}

interface IInFlightDnsCheck {
	promise: Promise<TDnsCheckResult>;
}

const dnsCache = new Map<string, IDnsCacheEntry>();
const inFlightDnsChecks = new Map<string, IInFlightDnsCheck>();

const DEFINITIVE_DNS_ERROR_CODES = new Set(['ENODATA', 'ENOTFOUND']);
const DNS_CACHE_MAX_ENTRIES = 1024;
const DNS_QUERY_MAX_IN_FLIGHT = 128;
const DNS_QUERY_TIMEOUT_MS = 5 * 1000;

function withDnsTimeout<T>(promise: Promise<T>) {
	return new Promise<T>((resolve, reject) => {
		const timeoutId = setTimeout(() => {
			reject(
				Object.assign(new Error('DNS lookup timed out'), {
					code: 'ETIMEOUT',
				})
			);
		}, DNS_QUERY_TIMEOUT_MS);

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
						: new Error('DNS lookup failed', { cause: error })
				);
			}
		);
	});
}

function getErrorCode(error: unknown) {
	if (!Error.isError(error) || !('code' in error)) {
		return '';
	}
	const { code } = error as { code?: unknown };
	return typeof code === 'string' ? code : '';
}

function classifyDnsError(error: unknown): TDnsCheckResult {
	const errorCode = getErrorCode(error);
	if (DEFINITIVE_DNS_ERROR_CODES.has(errorCode)) {
		return { errorCode, status: 'unavailable' };
	}

	return { errorCode, status: 'temporary' };
}

async function checkHostAddresses(
	resolver: IDnsResolver,
	exchange: string
): Promise<'ok' | 'temporary' | 'unavailable'> {
	const [ipv4, ipv6] = await Promise.allSettled([
		withDnsTimeout(resolver.resolve4(exchange)),
		withDnsTimeout(resolver.resolve6(exchange)),
	]);

	if (
		(ipv4.status === 'fulfilled' && ipv4.value.length > 0) ||
		(ipv6.status === 'fulfilled' && ipv6.value.length > 0)
	) {
		return 'ok';
	}

	const rejectedReasons: unknown[] = [];
	for (const result of [ipv4, ipv6]) {
		if (result.status === 'rejected') {
			rejectedReasons.push(result.reason as unknown);
		}
	}
	return rejectedReasons.some(
		(reason) => classifyDnsError(reason).status === 'temporary'
	)
		? 'temporary'
		: 'unavailable';
}

async function runDnsCheck(
	domain: string,
	resolver: IDnsResolver
): Promise<TDnsCheckResult> {
	try {
		let records: Awaited<ReturnType<IDnsResolver['resolveMx']>>;
		try {
			records = await withDnsTimeout(resolver.resolveMx(domain));
		} catch (error) {
			const classification = classifyDnsError(error);
			if (
				classification.status === 'unavailable' &&
				classification.errorCode === 'ENODATA'
			) {
				const fallback = await checkHostAddresses(resolver, domain);
				return { status: fallback };
			}
			return classification;
		}
		const normalizedExchanges = records.map((record) =>
			record.exchange.trim().replace(/\.$/u, '')
		);
		if (normalizedExchanges.includes('')) {
			return { status: 'unavailable' };
		}
		const exchanges = normalizedExchanges.filter(
			(exchange) => exchange.length > 0
		);
		if (exchanges.length === 0) {
			const fallback = await checkHostAddresses(resolver, domain);
			return { status: fallback };
		}

		const results = await Promise.all(
			exchanges.map((exchange) => checkHostAddresses(resolver, exchange))
		);
		if (results.includes('ok')) {
			return { status: 'ok' };
		}

		return results.includes('temporary')
			? { status: 'temporary' }
			: { status: 'unavailable' };
	} catch (error) {
		return classifyDnsError(error);
	}
}

function getCachedDnsResult(domain: string, now: number) {
	const cached = dnsCache.get(domain);
	if (cached === undefined) {
		return null;
	}
	if (cached.expiresAt <= now) {
		dnsCache.delete(domain);
		return null;
	}

	dnsCache.delete(domain);
	dnsCache.set(domain, cached);
	return cached.result;
}

function cacheDnsResult(domain: string, result: TDnsCheckResult, now: number) {
	if (dnsCache.size >= DNS_CACHE_MAX_ENTRIES) {
		const oldestDomain = dnsCache.keys().next().value;
		if (oldestDomain !== undefined) {
			dnsCache.delete(oldestDomain);
		}
	}
	dnsCache.set(domain, {
		expiresAt:
			now +
			(result.status === 'ok'
				? EMAIL_VERIFICATION_DNS_POSITIVE_TTL_MS
				: EMAIL_VERIFICATION_DNS_NEGATIVE_TTL_MS),
		result,
	});
}

export async function checkEmailDomain({
	domain,
	now,
	resolver,
}: {
	domain: string;
	now: number;
	resolver: IDnsResolver;
}) {
	const cached = getCachedDnsResult(domain, now);
	if (cached !== null) {
		return cached;
	}

	const inFlight = inFlightDnsChecks.get(domain);
	if (inFlight !== undefined) {
		return inFlight.promise;
	}
	if (inFlightDnsChecks.size >= DNS_QUERY_MAX_IN_FLIGHT) {
		return { errorCode: 'ECAPACITY', status: 'temporary' };
	}

	const promise = runDnsCheck(domain, resolver)
		.then((result) => {
			cacheDnsResult(domain, result, now);
			return result;
		})
		.finally(() => {
			inFlightDnsChecks.delete(domain);
		});
	inFlightDnsChecks.set(domain, { promise });

	return promise;
}

export function clearEmailDomainCache() {
	dnsCache.clear();
	inFlightDnsChecks.clear();
}

export const nodeDnsResolver: IDnsResolver = {
	async resolve4(hostname) {
		const addresses: string[] = await dnsPromises.resolve4(hostname);
		return addresses;
	},
	async resolve6(hostname) {
		const addresses: string[] = await dnsPromises.resolve6(hostname);
		return addresses;
	},
	async resolveMx(hostname) {
		const records: Array<{ exchange: string; priority: number }> =
			await dnsPromises.resolveMx(hostname);
		return records;
	},
};
