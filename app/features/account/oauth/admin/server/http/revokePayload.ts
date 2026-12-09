import isNil from 'lodash/isNil.js';

export interface IAdminOAuthRevokeBody {
	reason?: string;
}

export function parseAdminOAuthRevokeBody(
	value: unknown
): IAdminOAuthRevokeBody | null {
	if (isNil(value)) {
		return {};
	}
	if (typeof value !== 'object') {
		return null;
	}

	const reason = Object.getOwnPropertyDescriptor(value, 'reason')
		?.value as unknown;
	if (reason !== undefined && typeof reason !== 'string') {
		return null;
	}

	return reason === undefined ? {} : { reason };
}
