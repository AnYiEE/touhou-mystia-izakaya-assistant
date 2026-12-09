'use client';

import {
	type Dispatch,
	type RefObject,
	type SetStateAction,
	useCallback,
	useEffect,
	useRef,
	useState,
} from 'react';

import {
	type TAccountApiResult,
	refreshAccountOAuthGrants,
	revokeAccountOAuthGrant,
} from '@/features/account/client/api';
import { checkCurrentAccountAuthContext } from '@/features/account/client/session';
import {
	accountStore,
	checkAccountEmailVerificationRequired,
} from '@/features/account/client/state/accountStore';
import type {
	IAccountOAuthGrant,
	IAccountOAuthGrantInitialData,
	IAccountOAuthGrantListData,
	IAccountSessionRecord,
	IAccountUserProfile,
} from '@/features/account/contracts';
import { trackEvent } from '@/features/analytics/client/trackEvent';

import { getLogSafeErrorCode } from '@/infrastructure/logging/errorCode';

import {
	type IAccountActionController,
	handleUnauthorizedAccountActionError,
	handleUnauthorizedAccountError,
} from './controller';
import { ACCOUNT_MANAGER_MESSAGE_KEYS } from './copy';

const accountOAuthGrantsRequestMap = new Map<
	string,
	Promise<TAccountApiResult<IAccountOAuthGrantListData>>
>();

function createAccountOAuthGrantsRequestKey(userId: string, csrfToken: string) {
	return `${userId}:${csrfToken}`;
}

function refreshAccountOAuthGrantsOnce(userId: string, csrfToken: string) {
	const requestKey = createAccountOAuthGrantsRequestKey(userId, csrfToken);

	return accountOAuthGrantsRequestMap.getOrInsertComputed(requestKey, () => {
		const request = refreshAccountOAuthGrants().finally(() => {
			if (accountOAuthGrantsRequestMap.get(requestKey) === request) {
				accountOAuthGrantsRequestMap.delete(requestKey);
			}
		});

		return request;
	});
}

interface IUseAccountOAuthGrantsOptions {
	accountAccessBlocked: boolean;
	bootstrapStatus: ReturnType<typeof accountStore.shared.bootstrapStatus.get>;
	controller: IAccountActionController;
	csrfToken: string | null;
	oauthGrantInitialData: IAccountOAuthGrantInitialData | null;
	sessionListUpdatedAtRef: RefObject<number>;
	setAccountSessions: Dispatch<SetStateAction<IAccountSessionRecord[]>>;
	setAccountSessionsUserId: Dispatch<SetStateAction<string | null>>;
	user: IAccountUserProfile | null;
	vibrate: () => void;
}

interface IUseAccountOAuthGrantsResult {
	handleRefreshOAuthGrants: () => void;
	handleRevokeOAuthGrant: () => void;
	handleRevokeOAuthGrantCancel: () => void;
	handleRevokeOAuthGrantOpen: (clientId: string) => void;
	isOAuthGrantListLoading: boolean;
	oauthGrants: IAccountOAuthGrant[];
	oauthGrantsUserId: string | null;
	revokeTargetClientId: string | null;
	revokingClientId: string | null;
}

export function useAccountOAuthGrants(
	options: IUseAccountOAuthGrantsOptions
): IUseAccountOAuthGrantsResult {
	const {
		accountAccessBlocked,
		bootstrapStatus,
		controller: { isSubmitting, setIsSubmitting, setMessage },
		csrfToken,
		oauthGrantInitialData,
		sessionListUpdatedAtRef,
		setAccountSessions,
		setAccountSessionsUserId,
		user,
		vibrate,
	} = options;
	const [isOAuthGrantListLoading, setIsOAuthGrantListLoading] =
		useState(false);

	const [oauthGrants, setOAuthGrants] = useState<IAccountOAuthGrant[]>([]);

	const [oauthGrantsUserId, setOAuthGrantsUserId] = useState<string | null>(
		null
	);

	const [revokeTargetClientId, setRevokeTargetClientId] = useState<
		string | null
	>(null);

	const [revokingClientId, setRevokingClientId] = useState<string | null>(
		null
	);

	const oauthGrantListUpdatedAtRef = useRef(0);

	const oauthGrantListRequestIdRef = useRef(0);

	const oauthGrantsFetchRequestedUserIdRef = useRef<string | null>(null);

	const refreshAccountOAuthGrantsForCurrentUser = useCallback(
		({ silent = false }: { silent?: boolean } = {}) => {
			if (user === null || csrfToken === null || accountAccessBlocked) {
				oauthGrantListRequestIdRef.current += 1;
				setIsOAuthGrantListLoading(false);
				setOAuthGrants([]);
				setOAuthGrantsUserId(null);
				return Promise.resolve(false);
			}

			const userId = user.id;
			const expectedUserContext = { expectedUserId: userId };
			const requestId = oauthGrantListRequestIdRef.current + 1;
			oauthGrantListRequestIdRef.current = requestId;
			setIsOAuthGrantListLoading(true);
			const isLatestRequest = () =>
				oauthGrantListRequestIdRef.current === requestId;
			const isCurrentUserRequest = () =>
				isLatestRequest() &&
				accountStore.shared.user.get()?.id === userId &&
				!checkAccountEmailVerificationRequired(
					accountStore.shared.user.get(),
					accountStore.shared.emailVerificationEnabled.get()
				) &&
				!accountStore.shared.passwordMustChange.get();

			return refreshAccountOAuthGrantsOnce(userId, csrfToken)
				.then((result) => {
					if (!isCurrentUserRequest()) {
						return false;
					}

					if (result.status === 'error') {
						if (
							handleUnauthorizedAccountActionError(
								result,
								expectedUserContext
							)
						) {
							return false;
						}

						if (!silent) {
							setMessage(result.message);
						}
						return false;
					}

					setOAuthGrants(result.data.grants);
					setOAuthGrantsUserId(userId);
					return true;
				})
				.catch((error: unknown) => {
					if (!isCurrentUserRequest()) {
						return false;
					}
					if (
						handleUnauthorizedAccountError(
							error,
							expectedUserContext
						)
					) {
						return false;
					}

					console.warn('Failed to list OAuth grants.', {
						errorCode: getLogSafeErrorCode(error),
					});
					if (!silent) {
						setMessage(
							Error.isError(error)
								? error.message
								: ACCOUNT_MANAGER_MESSAGE_KEYS.oauthGrantRefreshFailed
						);
					}

					return false;
				})
				.finally(() => {
					if (isLatestRequest()) {
						setIsOAuthGrantListLoading(false);
					}
				});
		},
		[accountAccessBlocked, csrfToken, setMessage, user]
	);

	useEffect(() => {
		if (user === null || csrfToken === null || accountAccessBlocked) {
			oauthGrantsFetchRequestedUserIdRef.current = null;
			oauthGrantListRequestIdRef.current += 1;
			setIsOAuthGrantListLoading(false);
			if (
				bootstrapStatus === 'anonymous' ||
				bootstrapStatus === 'loggedIn' ||
				accountAccessBlocked
			) {
				setAccountSessions([]);
				sessionListUpdatedAtRef.current = Date.now();
				setAccountSessionsUserId(null);
				accountStore.shared.sessionInitialData.set(null);
				accountStore.shared.oauthGrantInitialData.set(null);
				setOAuthGrants([]);
				oauthGrantListUpdatedAtRef.current = Date.now();
				setOAuthGrantsUserId(null);
			}
			return;
		}

		if (oauthGrantInitialData?.user_id === user.id) {
			accountStore.shared.oauthGrantInitialData.set(null);
			oauthGrantsFetchRequestedUserIdRef.current = user.id;
			if (
				oauthGrantInitialData.rendered_at <
				oauthGrantListUpdatedAtRef.current
			) {
				return;
			}
			setOAuthGrants(oauthGrantInitialData.grants);
			oauthGrantListUpdatedAtRef.current =
				oauthGrantInitialData.rendered_at;
			setOAuthGrantsUserId(user.id);
			return;
		}
		if (oauthGrantInitialData !== null) {
			accountStore.shared.oauthGrantInitialData.set(null);
			setOAuthGrants([]);
			oauthGrantListUpdatedAtRef.current = Date.now();
			setOAuthGrantsUserId(null);
			oauthGrantsFetchRequestedUserIdRef.current = null;
		}
		if (
			oauthGrantsUserId === user.id ||
			oauthGrantsFetchRequestedUserIdRef.current === user.id
		) {
			return;
		}

		oauthGrantsFetchRequestedUserIdRef.current = user.id;
		oauthGrantListUpdatedAtRef.current = Date.now();
		void refreshAccountOAuthGrantsForCurrentUser({ silent: true });
	}, [
		bootstrapStatus,
		csrfToken,
		accountAccessBlocked,
		refreshAccountOAuthGrantsForCurrentUser,
		sessionListUpdatedAtRef,
		setAccountSessions,
		setAccountSessionsUserId,
		oauthGrantInitialData,
		oauthGrantsUserId,
		user,
	]);

	const handleRefreshOAuthGrants = useCallback(() => {
		vibrate();
		trackEvent(trackEvent.category.click, 'account.oauth.refresh');
		void refreshAccountOAuthGrantsForCurrentUser();
	}, [refreshAccountOAuthGrantsForCurrentUser, vibrate]);

	const handleRevokeOAuthGrantOpen = useCallback((clientId: string) => {
		setRevokeTargetClientId(clientId);
	}, []);

	const handleRevokeOAuthGrantCancel = useCallback(() => {
		setRevokeTargetClientId(null);
	}, []);

	const handleRevokeOAuthGrant = useCallback(() => {
		if (
			csrfToken === null ||
			user === null ||
			revokeTargetClientId === null ||
			isSubmitting
		) {
			return;
		}

		vibrate();

		const clientId = revokeTargetClientId;

		trackEvent(trackEvent.category.click, 'account.oauth.revoke', clientId);

		const expectedAuthContext = {
			expectedCsrfToken: csrfToken,
			expectedUserId: user.id,
		};
		oauthGrantListRequestIdRef.current += 1;
		setIsOAuthGrantListLoading(false);
		setRevokeTargetClientId(null);
		setRevokingClientId(clientId);
		setIsSubmitting(true);

		revokeAccountOAuthGrant(clientId, csrfToken)
			.then((result) => {
				if (!checkCurrentAccountAuthContext(expectedAuthContext)) {
					return;
				}

				if (result.status === 'error') {
					if (
						handleUnauthorizedAccountActionError(
							result,
							expectedAuthContext
						)
					) {
						return;
					}

					setMessage(result.message);
					return;
				}

				setOAuthGrants((prev) =>
					prev.filter((grant) => grant.client.id !== clientId)
				);
				oauthGrantListUpdatedAtRef.current = Date.now();
				setMessage(ACCOUNT_MANAGER_MESSAGE_KEYS.oauthGrantRevoked);
			})
			.catch((error: unknown) => {
				if (!checkCurrentAccountAuthContext(expectedAuthContext)) {
					return;
				}

				if (
					handleUnauthorizedAccountError(error, expectedAuthContext)
				) {
					return;
				}

				setMessage(
					Error.isError(error)
						? error.message
						: ACCOUNT_MANAGER_MESSAGE_KEYS.oauthGrantRevokeFailed
				);
			})
			.finally(() => {
				setRevokingClientId(null);
				setIsSubmitting(false);
			});
	}, [
		csrfToken,
		isSubmitting,
		revokeTargetClientId,
		setIsSubmitting,
		setMessage,
		user,
		vibrate,
	]);

	return {
		handleRefreshOAuthGrants,
		handleRevokeOAuthGrant,
		handleRevokeOAuthGrantCancel,
		handleRevokeOAuthGrantOpen,
		isOAuthGrantListLoading,
		oauthGrants,
		oauthGrantsUserId,
		revokeTargetClientId,
		revokingClientId,
	};
}
