import type { TSsoCallbackEvent } from '@/infrastructure/database/schema';

import { checkIsRecord } from '@/shared/utilities/objects/checkIsRecord';

export const SSO_CALLBACK_METADATA_MAX_STRING_LENGTH = 256;

export interface IGrantRevokedCallbackMetadata {
	reason: string | null;
}

export interface IUserStatusCallbackMetadata {}

export interface IUserProfileUpdatedCallbackMetadata {
	new_nickname: string | null;
	new_username: string;
	old_nickname?: string | null;
	old_username?: string;
}

export interface IClientStatusCallbackMetadata {
	reason: string;
}

export interface ISecretRotatedCallbackMetadata {
	action: 'created' | 'disabled' | 'enabled' | 'revoked';
	secret_id: string;
}

export interface ISsoCallbackMetadataMap {
	client_deleted: IClientStatusCallbackMetadata;
	client_disabled: IClientStatusCallbackMetadata;
	grant_revoked: IGrantRevokedCallbackMetadata;
	secret_rotated: ISecretRotatedCallbackMetadata;
	user_deleted: IUserStatusCallbackMetadata;
	user_disabled: IUserStatusCallbackMetadata;
	user_profile_updated: IUserProfileUpdatedCallbackMetadata;
}

export type TSsoCallbackMetadata = ISsoCallbackMetadataMap[TSsoCallbackEvent] &
	Record<string, boolean | null | number | string>;

export type TSsoUserCallbackInput =
	| { event: 'grant_revoked'; metadata: IGrantRevokedCallbackMetadata }
	| { event: 'user_deleted'; metadata?: IUserStatusCallbackMetadata }
	| { event: 'user_disabled'; metadata?: IUserStatusCallbackMetadata }
	| {
			event: 'user_profile_updated';
			metadata: IUserProfileUpdatedCallbackMetadata;
	  };

export type TSsoClientCallbackInput =
	| {
			event: 'client_deleted' | 'client_disabled';
			metadata: IClientStatusCallbackMetadata;
	  }
	| { event: 'secret_rotated'; metadata: ISecretRotatedCallbackMetadata };

function readString(
	value: Record<string, unknown>,
	key: string
): string | null | undefined {
	const property = value[key];
	if (property === undefined || property === null) {
		return property;
	}

	return typeof property === 'string' &&
		property.length <= SSO_CALLBACK_METADATA_MAX_STRING_LENGTH
		? property
		: undefined;
}

function normalizeStatusMetadata() {
	return {};
}

function normalizeUserProfileMetadata(value: Record<string, unknown>) {
	const newNickname = readString(value, 'new_nickname');
	const newUsername = readString(value, 'new_username');
	const oldNickname = readString(value, 'old_nickname');
	const oldUsername = readString(value, 'old_username');

	if (
		newNickname === undefined ||
		typeof newUsername !== 'string' ||
		oldNickname === undefined ||
		oldUsername === undefined
	) {
		return null;
	}

	return {
		new_nickname: newNickname,
		new_username: newUsername,
		...(value['old_nickname'] === undefined
			? {}
			: { old_nickname: oldNickname }),
		...(value['old_username'] === undefined
			? {}
			: { old_username: oldUsername }),
	};
}

export function normalizeSsoCallbackMetadata(
	event: TSsoCallbackEvent,
	value: unknown
): TSsoCallbackMetadata | null {
	const metadata = checkIsRecord(value) ? value : {};

	switch (event) {
		case 'grant_revoked': {
			const reason = readString(metadata, 'reason');
			return reason === undefined || reason === null
				? { reason: null }
				: typeof reason === 'string'
					? { reason }
					: null;
		}
		case 'client_deleted':
		case 'client_disabled': {
			const reason = readString(metadata, 'reason');
			return typeof reason === 'string' ? { reason } : null;
		}
		case 'secret_rotated': {
			const action = readString(metadata, 'action');
			const secretId = readString(metadata, 'secret_id');
			return typeof action === 'string' &&
				['created', 'disabled', 'enabled', 'revoked'].includes(
					action
				) &&
				typeof secretId === 'string'
				? {
						action: action as ISecretRotatedCallbackMetadata['action'],
						secret_id: secretId,
					}
				: null;
		}
		case 'user_profile_updated':
			return normalizeUserProfileMetadata(metadata);
		case 'user_deleted':
		case 'user_disabled':
			return normalizeStatusMetadata();
	}
}

export function parseSsoCallbackMetadata(
	event: TSsoCallbackEvent,
	value: string
) {
	try {
		return normalizeSsoCallbackMetadata(event, JSON.parse(value));
	} catch {
		return normalizeSsoCallbackMetadata(event, {});
	}
}
