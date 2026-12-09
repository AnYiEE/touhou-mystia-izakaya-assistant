'use client';

import {
	type SyntheticEvent,
	useCallback,
	useEffect,
	useRef,
	useState,
} from 'react';

import { accountStore } from '@/features/account/client/state/accountStore';
import type {
	IAdminMeData,
	IAdminOAuthUserClientGrant,
	IAdminOAuthUserGrantsData,
	IAdminUserDetailData,
} from '@/features/account/contracts';
import {
	listAdminUserOAuthGrants,
	revokeAdminUserOAuthGrant,
	revokeAdminUserOAuthGrants,
} from '@/features/account/oauth/admin/client/api/grants';
import {
	clearAdminUserData,
	deleteAdminUserSessions,
	disableAdminUser,
	enableAdminUser,
	fetchAdminMe,
	refreshAdminUserDetail,
	resendAdminUserEmailVerification,
	resetAdminUserPassword,
	restoreAdminUser,
	revokeAdminEmailVerification,
	updateAdminEmailVerificationBypass,
	validateAdminPendingEmail,
} from '@/features/admin/client/api';
import { ADMIN_LIST_DEBOUNCE_MS } from '@/features/admin/client/components/filters';
import {
	clearAdminSession,
	isAdminSessionInvalidResult,
} from '@/features/admin/client/session';
import type {
	IAdminUserDetailInitialData,
	TAdminUserDetailApiResult,
} from '@/features/admin/contracts';
import {
	ADMIN_MESSAGE_MAP,
	createAdminOAuthGrantRevokeAllSuccessMessage,
	createAdminSuccessWithDetailRefreshFailureMessage,
} from '@/features/admin/copy';
import { trackEvent } from '@/features/analytics/client/trackEvent';

import { type TLocale } from '@/shared/i18n/locale';

import type { TAdminUserDetailConfirmAction } from './contracts';

const pageInputRegexp = /^\d*$/u;

export function useAdminUserDetailController(
	initialData: IAdminUserDetailInitialData
) {
	const id = initialData.userId;

	const adminListHref = initialData.listHref;
	const adminListLabel = initialData.listLabel;

	const [admin, setAdmin] = useState<IAdminMeData | null>(initialData.admin);

	const [detail, setDetail] = useState<IAdminUserDetailData | null>(
		initialData.detail
	);

	const [message, setMessage] = useState<string | null>(initialData.message);

	const [password, setPassword] = useState('');
	const [emailVerificationLocale, setEmailVerificationLocale] =
		useState<TLocale>('zh-CN');

	const [confirmAction, setConfirmAction] =
		useState<TAdminUserDetailConfirmAction>(null);

	const [isAuthLoading, setIsAuthLoading] = useState(
		initialData.isAuthLoading
	);

	const [isLoading, setIsLoading] = useState(false);

	const [oauthGrantPage, setOAuthGrantPage] = useState(
		initialData.oauthGrants?.page ?? 1
	);

	const [oauthGrantPageInput, setOAuthGrantPageInput] = useState(
		String(initialData.oauthGrants?.page ?? 1)
	);

	const [oauthGrantPageSize, setOAuthGrantPageSize] = useState<
		number | undefined
	>(initialData.oauthGrants?.page_size);

	const [oauthGrantQuery, setOAuthGrantQuery] = useState('');

	const [oauthGrantTotalCount, setOAuthGrantTotalCount] = useState<
		number | undefined
	>(initialData.oauthGrants?.total_count);

	const [oauthGrantTotalPages, setOAuthGrantTotalPages] = useState(
		Math.max(1, initialData.oauthGrants?.total_pages ?? 1)
	);

	const [oauthGrants, setOAuthGrants] = useState<
		IAdminOAuthUserClientGrant[]
	>(initialData.oauthGrants?.grants ?? []);

	const [isOAuthGrantLoading, setIsOAuthGrantLoading] = useState(false);

	const [revokingOAuthClientId, setRevokingOAuthClientId] = useState<
		string | null
	>(null);

	const [isRevokingAllOAuthGrants, setIsRevokingAllOAuthGrants] =
		useState(false);

	const detailRequestIdRef = useRef(0);

	const oauthGrantRequestIdRef = useRef(0);

	const oauthGrantMutationRequestIdRef = useRef(0);

	const detailMutationInFlightRef = useRef(false);

	const oauthGrantMutationInFlightRef = useRef(false);

	const isServerInitialDetailRef = useRef(initialData.isDetailServerLoaded);

	const hasRequestedInitialOAuthGrantsRef = useRef(
		initialData.oauthGrants !== null
	);

	const oauthGrantQueryTimeoutRef = useRef<ReturnType<
		typeof setTimeout
	> | null>(null);

	const adminCsrfToken = admin?.csrf_token;

	const createDetailRequestId = useCallback(() => {
		detailRequestIdRef.current += 1;
		return detailRequestIdRef.current;
	}, []);

	const checkDetailRequestId = useCallback(
		(requestId: number) => detailRequestIdRef.current === requestId,
		[]
	);

	const createOAuthGrantRequestId = useCallback(() => {
		oauthGrantRequestIdRef.current += 1;
		return oauthGrantRequestIdRef.current;
	}, []);

	const checkOAuthGrantRequestId = useCallback(
		(requestId: number) => oauthGrantRequestIdRef.current === requestId,
		[]
	);

	const createOAuthGrantMutationRequestId = useCallback(() => {
		oauthGrantMutationRequestIdRef.current += 1;
		return oauthGrantMutationRequestIdRef.current;
	}, []);

	const checkOAuthGrantMutationRequestId = useCallback(
		(requestId: number) =>
			oauthGrantMutationRequestIdRef.current === requestId,
		[]
	);

	const cancelPendingOAuthGrantQueryRefresh = useCallback(() => {
		if (oauthGrantQueryTimeoutRef.current === null) {
			return;
		}

		clearTimeout(oauthGrantQueryTimeoutRef.current);
		oauthGrantQueryTimeoutRef.current = null;
	}, []);

	const handleActionError = useCallback(
		(error: Extract<TAdminUserDetailApiResult, { status: 'error' }>) => {
			if (isAdminSessionInvalidResult(error)) {
				clearAdminSession();
				setAdmin(null);
				setDetail(null);
			}

			setMessage(error.displayMessage);
		},
		[]
	);

	const refreshDetail = useCallback(() => {
		setIsLoading(true);
		setConfirmAction(null);
		setMessage(null);

		const requestId = createDetailRequestId();
		return refreshAdminUserDetail(id)
			.then((result) => {
				if (!checkDetailRequestId(requestId)) {
					return false;
				}
				if (result.status === 'ok') {
					setDetail(result.detail);
					setMessage(null);
					return true;
				}

				handleActionError(result);
				return false;
			})
			.catch((error: unknown) => {
				if (!checkDetailRequestId(requestId)) {
					return false;
				}
				setMessage(
					Error.isError(error)
						? error.message
						: ADMIN_MESSAGE_MAP.userDetailReadFailed
				);
				return false;
			})
			.finally(() => {
				if (checkDetailRequestId(requestId)) {
					setIsLoading(false);
				}
			});
	}, [checkDetailRequestId, createDetailRequestId, handleActionError, id]);

	const runAction = useCallback(
		(
			action: () => Promise<TAdminUserDetailApiResult>,
			success: string,
			onSuccess?: () => void
		) => {
			if (detailMutationInFlightRef.current) {
				return;
			}

			detailMutationInFlightRef.current = true;
			setIsLoading(true);
			setConfirmAction(null);
			setMessage(null);

			const requestId = createDetailRequestId();
			void action()
				.then((result) => {
					if (!checkDetailRequestId(requestId)) {
						return;
					}
					if (result.status === 'error') {
						handleActionError(result);
						return;
					}
					if (result.status === 'mutation-committed-detail-error') {
						onSuccess?.();
						setMessage(
							createAdminSuccessWithDetailRefreshFailureMessage(
								success,
								result.detailError.displayMessage
							)
						);
						return;
					}

					onSuccess?.();
					setDetail(result.detail);
					setMessage(success);
				})
				.catch((error: unknown) => {
					if (!checkDetailRequestId(requestId)) {
						return;
					}
					setMessage(
						Error.isError(error)
							? error.message
							: ADMIN_MESSAGE_MAP.operationFailed
					);
				})
				.finally(() => {
					detailMutationInFlightRef.current = false;
					if (checkDetailRequestId(requestId)) {
						setIsLoading(false);
					}
				});
		},
		[checkDetailRequestId, createDetailRequestId, handleActionError]
	);

	const handleResetPassword = useCallback(() => {
		if (adminCsrfToken === undefined) {
			return;
		}

		trackEvent(
			trackEvent.category.click,
			'admin.user.action.resetPassword'
		);

		runAction(
			() => resetAdminUserPassword(id, { password }, adminCsrfToken),
			'密码已重置',
			() => {
				setPassword('');
			}
		);
	}, [adminCsrfToken, id, password, runAction]);

	const handleEnableUser = useCallback(() => {
		if (adminCsrfToken === undefined) {
			return;
		}

		trackEvent(trackEvent.category.click, 'admin.user.action.enableUser');

		runAction(() => enableAdminUser(id, adminCsrfToken), '用户已启用');
	}, [adminCsrfToken, id, runAction]);

	const handleRestoreUser = useCallback(() => {
		if (adminCsrfToken === undefined) {
			return;
		}

		trackEvent(trackEvent.category.click, 'admin.user.action.restoreUser');

		runAction(
			() => restoreAdminUser(id, adminCsrfToken),
			'账号已恢复为禁用状态'
		);
	}, [adminCsrfToken, id, runAction]);

	const handleDisableUser = useCallback(() => {
		if (adminCsrfToken === undefined) {
			return;
		}

		trackEvent(trackEvent.category.click, 'admin.user.action.disableUser');

		runAction(() => disableAdminUser(id, adminCsrfToken), '用户已禁用');
	}, [adminCsrfToken, id, runAction]);

	const handleDeleteUserSessions = useCallback(() => {
		if (adminCsrfToken === undefined) {
			return;
		}

		trackEvent(
			trackEvent.category.click,
			'admin.user.action.deleteSessions'
		);

		runAction(
			() => deleteAdminUserSessions(id, adminCsrfToken),
			'已踢出全部设备'
		);
	}, [adminCsrfToken, id, runAction]);

	const handleClearUserData = useCallback(() => {
		if (adminCsrfToken === undefined) {
			return;
		}

		trackEvent(trackEvent.category.click, 'admin.user.action.clearData');

		runAction(
			() => clearAdminUserData(id, adminCsrfToken),
			'账号数据已清空'
		);
	}, [adminCsrfToken, id, runAction]);

	const handleEmailVerificationResend = useCallback(() => {
		if (adminCsrfToken === undefined) {
			return;
		}
		trackEvent(
			trackEvent.category.click,
			'admin.user.action.resendEmailVerification',
			id
		);
		runAction(
			() =>
				resendAdminUserEmailVerification(
					id,
					emailVerificationLocale,
					adminCsrfToken
				),
			'验证邮件已重新发送'
		);
	}, [adminCsrfToken, emailVerificationLocale, id, runAction]);

	const handleEmailVerificationValidate = useCallback(() => {
		if (adminCsrfToken === undefined) {
			return;
		}
		trackEvent(
			trackEvent.category.click,
			'admin.user.action.validatePendingEmail',
			id
		);
		runAction(
			() => validateAdminPendingEmail(id, adminCsrfToken),
			'待验证的邮箱已标记为已验证'
		);
	}, [adminCsrfToken, id, runAction]);

	const handleEmailVerificationRevoke = useCallback(() => {
		if (adminCsrfToken === undefined) {
			return;
		}
		trackEvent(
			trackEvent.category.click,
			'admin.user.action.revokeEmailVerification',
			id
		);
		runAction(
			() => revokeAdminEmailVerification(id, adminCsrfToken),
			'邮箱验证已撤销'
		);
	}, [adminCsrfToken, id, runAction]);

	const handleEmailVerificationBypassChange = useCallback(
		(enabled: boolean) => {
			if (adminCsrfToken === undefined) {
				return;
			}
			trackEvent(
				trackEvent.category.click,
				'admin.user.action.toggleEmailVerificationBypass',
				`${enabled ? 'enabled' : 'disabled'}:${id}`
			);
			runAction(
				() =>
					updateAdminEmailVerificationBypass(
						id,
						enabled,
						adminCsrfToken
					),
				enabled ? '已人工通过邮箱验证' : '已撤销人工通过'
			);
		},
		[adminCsrfToken, id, runAction]
	);

	const applyOAuthGrantData = useCallback(
		(data: IAdminOAuthUserGrantsData) => {
			setOAuthGrants(data.grants);
			setOAuthGrantPage(data.page);
			setOAuthGrantPageSize(data.page_size);
			setOAuthGrantTotalCount(data.total_count);
			setOAuthGrantTotalPages(Math.max(1, data.total_pages));
		},
		[]
	);

	const requestOAuthGrants = useCallback(
		(nextPage: number, nextQuery: string) => {
			if (admin === null) {
				return;
			}

			setIsOAuthGrantLoading(true);
			setMessage(null);

			const requestId = createOAuthGrantRequestId();
			void listAdminUserOAuthGrants(id, {
				page: nextPage,
				query: nextQuery.trim(),
			})
				.then((result) => {
					if (!checkOAuthGrantRequestId(requestId)) {
						return;
					}
					if (result.status === 'error') {
						if (isAdminSessionInvalidResult(result)) {
							clearAdminSession();
							setAdmin(null);
							setDetail(null);
							return;
						}

						setMessage(result.displayMessage);
						return;
					}

					applyOAuthGrantData(result.data);
				})
				.catch((error: unknown) => {
					if (!checkOAuthGrantRequestId(requestId)) {
						return;
					}
					setMessage(
						Error.isError(error)
							? error.message
							: ADMIN_MESSAGE_MAP.oauthGrantReadFailed
					);
				})
				.finally(() => {
					if (checkOAuthGrantRequestId(requestId)) {
						setIsOAuthGrantLoading(false);
					}
				});
		},
		[
			admin,
			applyOAuthGrantData,
			checkOAuthGrantRequestId,
			createOAuthGrantRequestId,
			id,
		]
	);

	const refreshOAuthGrants = useCallback(
		(nextPage = oauthGrantPage) => {
			requestOAuthGrants(nextPage, oauthGrantQuery);
		},
		[requestOAuthGrants, oauthGrantPage, oauthGrantQuery]
	);

	const handleOAuthGrantQueryChange = useCallback(
		(value: string) => {
			setOAuthGrantQuery(value);
			cancelPendingOAuthGrantQueryRefresh();

			if (admin === null || detail?.user.id !== id) {
				return;
			}

			oauthGrantQueryTimeoutRef.current = setTimeout(() => {
				oauthGrantQueryTimeoutRef.current = null;
				requestOAuthGrants(1, value);
			}, ADMIN_LIST_DEBOUNCE_MS);
		},
		[
			admin,
			cancelPendingOAuthGrantQueryRefresh,
			detail,
			id,
			requestOAuthGrants,
		]
	);

	const handleRevokeAllOAuthGrants = useCallback(() => {
		if (
			adminCsrfToken === undefined ||
			oauthGrantMutationInFlightRef.current
		) {
			return;
		}

		trackEvent(
			trackEvent.category.click,
			'admin.user.action.revokeAllGrants',
			id
		);

		setIsRevokingAllOAuthGrants(true);
		oauthGrantMutationInFlightRef.current = true;
		setConfirmAction(null);
		setMessage(null);

		const requestId = createOAuthGrantMutationRequestId();
		void revokeAdminUserOAuthGrants(id, adminCsrfToken)
			.then((result) => {
				if (!checkOAuthGrantMutationRequestId(requestId)) {
					return;
				}
				if (result.status === 'error') {
					if (isAdminSessionInvalidResult(result)) {
						clearAdminSession();
						setAdmin(null);
						setDetail(null);
						return;
					}

					setMessage(result.displayMessage);
					return;
				}

				setMessage(
					createAdminOAuthGrantRevokeAllSuccessMessage(
						result.data.revoked_count
					)
				);
				refreshOAuthGrants(1);
			})
			.catch((error: unknown) => {
				if (!checkOAuthGrantMutationRequestId(requestId)) {
					return;
				}
				setMessage(
					Error.isError(error)
						? error.message
						: ADMIN_MESSAGE_MAP.oauthGrantRevokeAllFailed
				);
			})
			.finally(() => {
				oauthGrantMutationInFlightRef.current = false;
				if (checkOAuthGrantMutationRequestId(requestId)) {
					setIsRevokingAllOAuthGrants(false);
				}
			});
	}, [
		adminCsrfToken,
		checkOAuthGrantMutationRequestId,
		createOAuthGrantMutationRequestId,
		id,
		refreshOAuthGrants,
	]);

	const handleRefreshDetail = useCallback(() => {
		trackEvent(
			trackEvent.category.click,
			'admin.user.action.refreshDetail'
		);
		void refreshDetail().then((shouldRefreshOAuthGrants) => {
			if (shouldRefreshOAuthGrants) {
				refreshOAuthGrants(1);
			}
		});
	}, [refreshDetail, refreshOAuthGrants]);

	const handlePreviousOAuthGrantPage = useCallback(() => {
		refreshOAuthGrants(Math.max(1, oauthGrantPage - 1));
	}, [refreshOAuthGrants, oauthGrantPage]);

	const handleNextOAuthGrantPage = useCallback(() => {
		refreshOAuthGrants(oauthGrantPage + 1);
	}, [refreshOAuthGrants, oauthGrantPage]);

	const handleOAuthGrantPageInputChange = useCallback((value: string) => {
		if (pageInputRegexp.test(value)) {
			setOAuthGrantPageInput(value);
		}
	}, []);

	const handleOAuthGrantPageJumpSubmit = useCallback(
		(event: SyntheticEvent<HTMLFormElement>) => {
			event.preventDefault();

			const targetPage = Number.parseInt(oauthGrantPageInput, 10);
			if (!Number.isSafeInteger(targetPage) || targetPage < 1) {
				setOAuthGrantPageInput(String(oauthGrantPage));
				return;
			}

			refreshOAuthGrants(Math.min(targetPage, oauthGrantTotalPages));
		},
		[
			refreshOAuthGrants,
			oauthGrantPage,
			oauthGrantPageInput,
			oauthGrantTotalPages,
		]
	);

	const handleRevokeOAuthGrant = useCallback(
		(clientId: string) => {
			if (
				adminCsrfToken === undefined ||
				oauthGrantMutationInFlightRef.current
			) {
				return;
			}

			trackEvent(
				trackEvent.category.click,
				'admin.user.action.revokeGrant',
				`${id}:${clientId}`
			);

			setRevokingOAuthClientId(clientId);
			oauthGrantMutationInFlightRef.current = true;
			setConfirmAction(null);
			setMessage(null);

			const requestId = createOAuthGrantMutationRequestId();
			void revokeAdminUserOAuthGrant(id, clientId, adminCsrfToken)
				.then((result) => {
					if (!checkOAuthGrantMutationRequestId(requestId)) {
						return;
					}
					if (result.status === 'error') {
						if (isAdminSessionInvalidResult(result)) {
							clearAdminSession();
							setAdmin(null);
							setDetail(null);
							return;
						}

						setMessage(result.displayMessage);
						return;
					}

					setMessage(ADMIN_MESSAGE_MAP.oauthGrantRevoked);
					refreshOAuthGrants(oauthGrantPage);
				})
				.catch((error: unknown) => {
					if (!checkOAuthGrantMutationRequestId(requestId)) {
						return;
					}
					setMessage(
						Error.isError(error)
							? error.message
							: ADMIN_MESSAGE_MAP.oauthGrantRevokeFailed
					);
				})
				.finally(() => {
					oauthGrantMutationInFlightRef.current = false;
					if (checkOAuthGrantMutationRequestId(requestId)) {
						setRevokingOAuthClientId(null);
					}
				});
		},
		[
			adminCsrfToken,
			checkOAuthGrantMutationRequestId,
			createOAuthGrantMutationRequestId,
			id,
			refreshOAuthGrants,
			oauthGrantPage,
		]
	);

	useEffect(
		() => () => {
			cancelPendingOAuthGrantQueryRefresh();
			detailRequestIdRef.current += 1;
			oauthGrantRequestIdRef.current += 1;
			oauthGrantMutationRequestIdRef.current += 1;
		},
		[cancelPendingOAuthGrantQueryRefresh]
	);

	useEffect(() => {
		if (initialData.admin !== null) {
			accountStore.shared.adminCsrfToken.set(
				initialData.admin.csrf_token
			);
			setIsAuthLoading(false);
			return;
		}

		let isMounted = true;
		void fetchAdminMe()
			.then((result) => {
				if (!isMounted) {
					return;
				}
				if (result.status === 'error') {
					if (isAdminSessionInvalidResult(result)) {
						clearAdminSession();
						setAdmin(null);
					} else {
						setMessage(result.displayMessage);
					}
					return;
				}

				accountStore.shared.adminCsrfToken.set(result.data.csrf_token);
				setAdmin(result.data);
			})
			.catch((error: unknown) => {
				if (!isMounted) {
					return;
				}
				setMessage(
					Error.isError(error)
						? error.message
						: ADMIN_MESSAGE_MAP.adminStateReadFailed
				);
			})
			.finally(() => {
				if (isMounted) {
					setIsAuthLoading(false);
				}
			});

		return () => {
			isMounted = false;
		};
	}, [initialData.admin]);

	useEffect(() => {
		if (admin !== null) {
			if (isServerInitialDetailRef.current) {
				isServerInitialDetailRef.current = false;
				return;
			}

			setDetail(null);
			setMessage(null);
			setPassword('');
			void refreshDetail();
		}
	}, [admin, id, refreshDetail]);

	useEffect(() => {
		if (
			!hasRequestedInitialOAuthGrantsRef.current &&
			initialData.oauthGrants === null &&
			admin !== null &&
			detail !== null &&
			detail.user.id === id
		) {
			hasRequestedInitialOAuthGrantsRef.current = true;
			refreshOAuthGrants(1);
		}
	}, [admin, detail, id, initialData.oauthGrants, refreshOAuthGrants]);

	useEffect(() => {
		if (admin === null || detail?.user.id !== id) {
			cancelPendingOAuthGrantQueryRefresh();
		}
	}, [admin, cancelPendingOAuthGrantQueryRefresh, detail, id]);

	useEffect(() => {
		setOAuthGrantPageInput(String(oauthGrantPage));
	}, [oauthGrantPage]);

	return {
		admin,
		adminListHref,
		adminListLabel,
		confirmAction,
		detail,
		emailVerificationLocale,
		handleClearUserData,
		handleDeleteUserSessions,
		handleDisableUser,
		handleEmailVerificationBypassChange,
		handleEmailVerificationResend,
		handleEmailVerificationRevoke,
		handleEmailVerificationValidate,
		handleEnableUser,
		handleNextOAuthGrantPage,
		handleOAuthGrantPageInputChange,
		handleOAuthGrantPageJumpSubmit,
		handleOAuthGrantQueryChange,
		handlePreviousOAuthGrantPage,
		handleRefreshDetail,
		handleResetPassword,
		handleRestoreUser,
		handleRevokeAllOAuthGrants,
		handleRevokeOAuthGrant,
		id,
		isAuthLoading,
		isLoading,
		isOAuthGrantLoading,
		isRevokingAllOAuthGrants,
		message,
		oauthGrantPage,
		oauthGrantPageInput,
		oauthGrantPageSize,
		oauthGrantQuery,
		oauthGrants,
		oauthGrantTotalCount,
		oauthGrantTotalPages,
		password,
		revokingOAuthClientId,
		setConfirmAction,
		setEmailVerificationLocale,
		setPassword,
	};
}
