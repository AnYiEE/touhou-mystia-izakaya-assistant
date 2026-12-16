'use client';

import {
	faArrowRightFromBracket,
	faCircleCheck,
	faEnvelope,
	faKey,
	faPen,
	faRotate,
	faShieldHalved,
	faTrash,
	faTriangleExclamation,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { usePathname } from 'next/navigation';
import {
	type SyntheticEvent,
	memo,
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
} from 'react';

import Button from '@/design/ui/components/button';
import Heading from '@/design/ui/components/heading';
import Input from '@/design/ui/components/input';

import {
	getEmailIdentity,
	normalizeEmail,
} from '@/domain/account/emailAddress';

import { publishAccountRuntimeInvalidation } from '@/features/account/client/accountRuntimeInvalidation';
import {
	cancelEmailVerification,
	fetchEmailVerificationStatus,
	sendEmailVerification,
} from '@/features/account/client/api';
import AccountConfirmButton from '@/features/account/client/components/AccountConfirmButton';
import AccountSupportLink from '@/features/account/client/components/AccountSupportLink';
import { AccountProfileSummary } from '@/features/account/client/components/accountManager/AccountProfilePanel';
import {
	AccountCollapseMotion,
	AccountPanel,
	AccountPanelTitle,
} from '@/features/account/client/components/accountManager/accountPanelLayout';
import { handleUnauthorizedAccountActionError } from '@/features/account/client/components/accountManager/controller';
import { ACCOUNT_MODAL_CLASS_NAMES } from '@/features/account/client/components/accountModalSpacing';
import { getAccountClientErrorMessage } from '@/features/account/client/errorMessage';
import { accountMessages } from '@/features/account/client/messages';
import { refreshAccountStateFromInvalidation } from '@/features/account/client/session';
import {
	accountStore,
	checkAccountEmailVerificationGateAcknowledged,
	shouldBypassAccountEmailVerificationGateForPath,
} from '@/features/account/client/state/accountStore';
import {
	executeAccountLogoutWorkspace,
	executeActiveAccountDeletionWorkspace,
} from '@/features/account/client/workspace/lifecycle';
import {
	captureAccountWorkspace,
	workspaceStore,
} from '@/features/account/client/workspace/workspaceStore';
import type { IAccountEmailVerificationState } from '@/features/account/contracts';
import { checkCurrentAccountEmailVerificationAction } from '@/features/account/emailVerification/client/checkCurrentAccountEmailVerificationAction';
import { createEmailVerificationStateFromUser } from '@/features/account/emailVerification/client/createEmailVerificationStateFromUser';
import {
	getEmailVerificationErrorMessage,
	getEmailVerificationRetryAfterSeconds,
	shouldRefreshAccountAfterEmailVerificationStatusError,
} from '@/features/account/emailVerification/client/errorMessages';
import { emailVerificationMessages } from '@/features/account/emailVerification/client/messages';
import { useEmailVerificationReauthentication } from '@/features/account/emailVerification/client/useEmailVerificationReauthentication';
import {
	EMAIL_VERIFICATION_STATUS_POLL_MS,
	EMAIL_VERIFICATION_WAITING_SEND_STATUS_SET,
} from '@/features/account/emailVerification/contracts';
import {
	checkEmailVerificationSendRequiresReauthentication,
	checkEmailVerificationTargetIsVerifiedEmail,
} from '@/features/account/emailVerification/sendPolicy';
import { trackEvent } from '@/features/analytics/client/trackEvent';
import { CoordinatedModal } from '@/features/overlays/client';

import { useI18n } from '@/shared/i18n/useI18n';
import { siteMessages } from '@/shared/site/messages';

const EMAIL_VERIFICATION_MODAL_COORDINATION = {
	id: 'account.email-verification-required',
	requestOwnership: 'external',
} as const;

type TCooldownErrorSurface = 'input' | 'message';

interface ITargetCooldown {
	email: string;
	endsAt: number;
	seconds: number;
}

export default memo(function AccountEmailVerificationModal() {
	const pathname = usePathname();
	const { locale, t } = useI18n(emailVerificationMessages);
	const { t: tAccount } = useI18n(accountMessages);
	const { t: tSite } = useI18n(siteMessages);
	const shortName = tSite('site.shortName');
	const csrfToken = accountStore.shared.csrfToken.use();
	const hasPassword = accountStore.shared.hasPassword.use();
	const emailVerificationGateAcknowledgement =
		accountStore.shared.emailVerificationGateAcknowledgement.use();
	const emailVerificationEnabled =
		accountStore.shared.emailVerificationEnabled.use();
	const user = accountStore.shared.user.use();
	const passwordMustChange = accountStore.shared.passwordMustChange.use();
	const workspacePhase = workspaceStore.phase.use();
	const [email, setEmail] = useState('');
	const [state, setState] = useState<IAccountEmailVerificationState | null>(
		null
	);
	const [emailInputError, setEmailInputError] = useState<string | null>(null);
	const [currentPassword, setCurrentPassword] = useState('');
	const [currentPasswordError, setCurrentPasswordError] = useState<
		string | null
	>(null);
	const [message, setMessage] = useState<string | null>(null);
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [isLogoutConfirmOpen, setIsLogoutConfirmOpen] = useState(false);
	const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
	const [isShowingSent, setIsShowingSent] = useState(false);
	const [isShowingSuccess, setIsShowingSuccess] = useState(false);
	const [cooldownEndsAt, setCooldownEndsAt] = useState(0);
	const [cooldownSeconds, setCooldownSeconds] = useState(0);
	const [cooldownErrorSurface, setCooldownErrorSurface] =
		useState<TCooldownErrorSurface | null>(null);
	const [targetCooldown, setTargetCooldown] =
		useState<ITargetCooldown | null>(null);
	const [actionsPortalContainer, setActionsPortalContainer] =
		useState<HTMLElement | null>(null);
	const wasOpenRef = useRef(false);
	const isEditingEmailRef = useRef(false);
	const hasUserEditedFormRef = useRef(false);
	const initializedMonitorUserIdRef = useRef<string | null>(null);
	const synchronizedUserRevisionRef = useRef<number | null>(null);
	const cooldownEndsAtRef = useRef(0);
	const targetCooldownEndsAtRef = useRef(0);
	const syncedPendingEmailRef = useRef<string | null>(null);
	const statusRequestIdRef = useRef(0);
	const {
		clearReauthentication,
		isLoading: isPasskeyLoading,
		isReauthenticated: hasPasskeyReauthenticated,
		reauthenticate: reauthenticateWithPasskey,
	} = useEmailVerificationReauthentication(csrfToken);
	const shouldBypassGate =
		shouldBypassAccountEmailVerificationGateForPath(pathname);
	const hasVerifiedWhileOpen =
		wasOpenRef.current && user?.email_verification.status === 'verified';
	const isGateAcknowledged = checkAccountEmailVerificationGateAcknowledged(
		user,
		emailVerificationGateAcknowledgement
	);

	const isOpen =
		!shouldBypassGate &&
		!isGateAcknowledged &&
		workspacePhase === 'ready' &&
		!passwordMustChange &&
		user !== null &&
		(isShowingSuccess ||
			hasVerifiedWhileOpen ||
			(user.email_verification.status === 'unverified' &&
				emailVerificationEnabled));
	const shouldMonitor =
		!shouldBypassGate &&
		!isGateAcknowledged &&
		workspacePhase === 'ready' &&
		!passwordMustChange &&
		user !== null &&
		emailVerificationEnabled &&
		(isShowingSuccess ||
			hasVerifiedWhileOpen ||
			user.email_verification.status === 'unverified');
	const currentPendingEmail =
		state !== null &&
		user !== null &&
		state.revision === user.email_verification.revision
			? state.pending_email
			: (user?.email_verification.pending_email ?? null);
	const hasPendingEmail = currentPendingEmail !== null;
	const hasActiveLink =
		state !== null &&
		user !== null &&
		state.revision === user.email_verification.revision
			? state.has_active_link
			: user?.email_verification.has_active_link === true;
	const shouldPollStatus =
		shouldMonitor && !isShowingSuccess && hasPendingEmail && hasActiveLink;
	useEffect(() => {
		accountStore.syncEmailVerificationGate();
	}, [pathname]);

	useEffect(() => {
		if (isOpen) {
			trackEvent.withoutInteractionCount(
				trackEvent.category.show,
				'account.emailVerification.modalShown'
			);
		}
	}, [isOpen]);

	const extendCooldown = useCallback((seconds: number) => {
		if (seconds <= 0) {
			return;
		}
		const nextCooldownEndsAt = Date.now() + seconds * 1000;
		if (nextCooldownEndsAt <= cooldownEndsAtRef.current) {
			return;
		}
		cooldownEndsAtRef.current = nextCooldownEndsAt;
		setCooldownEndsAt(nextCooldownEndsAt);
		setCooldownSeconds(seconds);
	}, []);

	const extendTargetCooldown = useCallback(
		(email: string, seconds: number) => {
			const identity = getEmailIdentity(email);
			if (!identity || seconds <= 0) {
				return;
			}
			const nextCooldownEndsAt = Date.now() + seconds * 1000;
			if (nextCooldownEndsAt <= targetCooldownEndsAtRef.current) {
				return;
			}
			targetCooldownEndsAtRef.current = nextCooldownEndsAt;
			setTargetCooldown({
				email: identity,
				endsAt: nextCooldownEndsAt,
				seconds,
			});
		},
		[]
	);

	const applyState = useCallback(
		(
			nextState: IAccountEmailVerificationState,
			{ preserveDraft = false }: { preserveDraft?: boolean } = {}
		) => {
			setState(nextState);
			if (!preserveDraft) {
				hasUserEditedFormRef.current = false;
				setCurrentPassword('');
				setCurrentPasswordError(null);
				clearReauthentication();
			}
			accountStore.setEmailVerificationEnabled(nextState.enabled);
			if (nextState.status === 'verified') {
				cooldownEndsAtRef.current = 0;
				setCooldownSeconds(0);
				setCooldownEndsAt(0);
				setCooldownErrorSurface(null);
				targetCooldownEndsAtRef.current = 0;
				setTargetCooldown(null);
			} else {
				extendCooldown(nextState.cooldown_seconds_remaining);
			}
			if (
				nextState.pending_email !== null &&
				nextState.target_cooldown_seconds_remaining > 0
			) {
				extendTargetCooldown(
					nextState.pending_email,
					nextState.target_cooldown_seconds_remaining
				);
			}
			if (
				nextState.pending_email !== syncedPendingEmailRef.current &&
				!isEditingEmailRef.current
			) {
				syncedPendingEmailRef.current = nextState.pending_email;
				setEmail(nextState.pending_email ?? '');
			}
			const recentStatus = nextState.recent_send?.status ?? null;
			const isRecentSendForPendingEmail =
				nextState.recent_send === null ||
				(nextState.pending_email !== null &&
					getEmailIdentity(nextState.recent_send.email) ===
						getEmailIdentity(nextState.pending_email));
			setIsShowingSent(
				!isEditingEmailRef.current &&
					nextState.has_active_link &&
					nextState.pending_email !== null &&
					isRecentSendForPendingEmail &&
					(recentStatus === null ||
						EMAIL_VERIFICATION_WAITING_SEND_STATUS_SET.has(
							recentStatus
						))
			);
			setIsShowingSuccess(nextState.status === 'verified');
		},
		[clearReauthentication, extendCooldown, extendTargetCooldown]
	);

	const refreshStatus = useCallback(async () => {
		if (user === null) {
			return EMAIL_VERIFICATION_STATUS_POLL_MS;
		}
		const requestId = statusRequestIdRef.current + 1;
		statusRequestIdRef.current = requestId;
		const result = await fetchEmailVerificationStatus(user.id);
		if (requestId !== statusRequestIdRef.current) {
			return EMAIL_VERIFICATION_STATUS_POLL_MS;
		}
		if (result.status === 'error') {
			if (shouldRefreshAccountAfterEmailVerificationStatusError(result)) {
				void refreshAccountStateFromInvalidation().catch(() => {});
			}
			const retryAfter = result.data?.['retry_after'];
			return Math.max(
				EMAIL_VERIFICATION_STATUS_POLL_MS,
				typeof retryAfter === 'number' && Number.isFinite(retryAfter)
					? retryAfter * 1000
					: EMAIL_VERIFICATION_STATUS_POLL_MS * 2
			);
		}
		applyState(result.data.email_verification, {
			preserveDraft:
				isEditingEmailRef.current || hasUserEditedFormRef.current,
		});
		return EMAIL_VERIFICATION_STATUS_POLL_MS;
	}, [applyState, user]);

	useEffect(() => {
		if (!shouldMonitor) {
			statusRequestIdRef.current += 1;
			if (wasOpenRef.current) {
				setIsShowingSent(false);
				setIsShowingSuccess(false);
				setState(null);
				setMessage(null);
				isEditingEmailRef.current = false;
				hasUserEditedFormRef.current = false;
				cooldownEndsAtRef.current = 0;
				setCooldownErrorSurface(null);
				targetCooldownEndsAtRef.current = 0;
				setTargetCooldown(null);
				initializedMonitorUserIdRef.current = null;
				synchronizedUserRevisionRef.current = null;
			}
			wasOpenRef.current = false;
			return;
		}
		wasOpenRef.current = true;
		const isNewMonitorUser =
			initializedMonitorUserIdRef.current !== user.id;
		const isRevisionChanged =
			!isNewMonitorUser &&
			synchronizedUserRevisionRef.current !==
				user.email_verification.revision;
		if (isNewMonitorUser || isRevisionChanged) {
			statusRequestIdRef.current += 1;
			initializedMonitorUserIdRef.current = user.id;
			synchronizedUserRevisionRef.current =
				user.email_verification.revision;
			applyState(
				createEmailVerificationStateFromUser({
					enabled: emailVerificationEnabled,
					user,
				})
			);
			if (shouldPollStatus) {
				void refreshStatus().catch(() => {});
			}
		}
		let timer: ReturnType<typeof setTimeout> | null = null;
		let isCancelled = false;
		const scheduleRefresh = (delay = EMAIL_VERIFICATION_STATUS_POLL_MS) => {
			if (timer !== null) {
				clearTimeout(timer);
			}
			timer = setTimeout(() => {
				void (async () => {
					if (isCancelled) {
						return;
					}
					let nextDelay = EMAIL_VERIFICATION_STATUS_POLL_MS * 2;
					if (document.visibilityState === 'visible') {
						nextDelay = await refreshStatus().catch(
							() => EMAIL_VERIFICATION_STATUS_POLL_MS * 2
						);
					}
					scheduleRefresh(nextDelay);
				})();
			}, delay);
		};
		if (shouldPollStatus) {
			scheduleRefresh();
		}
		const handleFocus = () => {
			scheduleRefresh(0);
		};
		const handleVisibility = () => {
			if (document.visibilityState === 'visible') {
				scheduleRefresh(0);
			}
		};
		if (shouldPollStatus) {
			globalThis.addEventListener('focus', handleFocus);
			document.addEventListener('visibilitychange', handleVisibility);
		}

		return () => {
			isCancelled = true;
			if (timer !== null) {
				clearTimeout(timer);
			}
			globalThis.removeEventListener('focus', handleFocus);
			document.removeEventListener('visibilitychange', handleVisibility);
		};
	}, [
		applyState,
		emailVerificationEnabled,
		refreshStatus,
		shouldMonitor,
		shouldPollStatus,
		user,
	]);

	useEffect(() => {
		if (!shouldMonitor || cooldownEndsAt <= 0) {
			return;
		}
		const update = () => {
			const nextCooldownSeconds = Math.max(
				0,
				Math.ceil((cooldownEndsAt - Date.now()) / 1000)
			);
			setCooldownSeconds(nextCooldownSeconds);
			if (nextCooldownSeconds === 0) {
				cooldownEndsAtRef.current = 0;
			}
		};
		update();
		const interval = setInterval(update, 1000);
		return () => {
			clearInterval(interval);
		};
	}, [cooldownEndsAt, shouldMonitor]);

	const targetCooldownEndsAt = targetCooldown?.endsAt ?? 0;
	useEffect(() => {
		if (!shouldMonitor || targetCooldownEndsAt <= 0) {
			return;
		}
		const update = () => {
			setTargetCooldown((current) => {
				if (current === null) {
					return null;
				}
				const nextCooldownSeconds = Math.max(
					0,
					Math.ceil((current.endsAt - Date.now()) / 1000)
				);
				if (nextCooldownSeconds === 0) {
					targetCooldownEndsAtRef.current = 0;
					setCooldownErrorSurface(null);
					return null;
				}
				return { ...current, seconds: nextCooldownSeconds };
			});
		};
		update();
		const interval = setInterval(update, 1000);
		return () => {
			clearInterval(interval);
		};
	}, [shouldMonitor, targetCooldownEndsAt]);

	const pendingEmail = state?.pending_email ?? null;
	const displayEmail = email.trim();
	const deliveryEmail = normalizeEmail(displayEmail);
	const displayEmailNormalized =
		deliveryEmail?.normalized ?? displayEmail.toLowerCase();
	const currentTargetCooldownSeconds =
		targetCooldown?.email === displayEmailNormalized
			? targetCooldown.seconds
			: 0;
	const isEmailInvalid = displayEmail.length > 0 && deliveryEmail === null;
	const sendRequiresReauthentication =
		!checkEmailVerificationTargetIsVerifiedEmail({
			emailNormalized: displayEmailNormalized,
			verifiedEmailNormalized: state?.verified_email ?? null,
		}) &&
		checkEmailVerificationSendRequiresReauthentication({
			emailNormalized: displayEmailNormalized,
			hasActiveLink,
			pendingEmailNormalized: pendingEmail,
		});
	const hasSendReauthentication =
		!sendRequiresReauthentication ||
		hasPasskeyReauthenticated ||
		(hasPassword && currentPassword !== '');
	const isSubmitDisabled =
		isSubmitting ||
		csrfToken === null ||
		displayEmail.length === 0 ||
		isEmailInvalid ||
		cooldownSeconds > 0 ||
		currentTargetCooldownSeconds > 0 ||
		!hasSendReauthentication;
	const handleSend = useCallback(() => {
		if (isSubmitDisabled || user === null) {
			return;
		}
		trackEvent(
			trackEvent.category.click,
			isShowingSent
				? 'account.emailVerification.resend'
				: 'account.emailVerification.send',
			'blocking-modal'
		);
		const expectedRevision = user.email_verification.revision;
		const wasShowingSent = isShowingSent;
		statusRequestIdRef.current += 1;
		setIsSubmitting(true);
		setEmailInputError(null);
		setMessage(null);
		setCooldownErrorSurface(null);
		void sendEmailVerification(
			{
				email: displayEmail,
				...(sendRequiresReauthentication && currentPassword !== ''
					? { current_password: currentPassword }
					: {}),
			},
			csrfToken
		)
			.then((result) => {
				if (result.status === 'error') {
					trackEvent.withoutInteractionCount(
						trackEvent.category.error,
						wasShowingSent
							? 'account.emailVerification.resendFailed'
							: 'account.emailVerification.sendFailed',
						`blocking-modal:${result.message}`
					);
					if (result.message === 'invalid-password') {
						if (
							checkCurrentAccountEmailVerificationAction({
								csrfToken,
								revision: expectedRevision,
								userId: user.id,
							})
						) {
							setCurrentPasswordError(
								getAccountClientErrorMessage(
									'invalid-password',
									locale
								)
							);
						}
						return;
					}
					if (
						handleUnauthorizedAccountActionError(result, {
							expectedCsrfToken: csrfToken,
							expectedUserId: user.id,
						})
					) {
						return;
					}
					if (
						!checkCurrentAccountEmailVerificationAction({
							csrfToken,
							revision: expectedRevision,
							userId: user.id,
						})
					) {
						void refreshAccountStateFromInvalidation().catch(
							() => {}
						);
						return;
					}
					const errorState =
						result.data?.['email_verification'] === undefined
							? null
							: (result.data[
									'email_verification'
								] as IAccountEmailVerificationState);
					if (errorState !== null) {
						applyState(errorState);
					}
					if (
						result.message === 'email-verification-reauth-required'
					) {
						clearReauthentication();
					}
					setEmail(displayEmail);
					const isTargetCooldownError =
						result.message === 'email-verification-target-cooldown';
					const retryAfterSeconds =
						getEmailVerificationRetryAfterSeconds(result);
					if (retryAfterSeconds > 0) {
						if (isTargetCooldownError) {
							extendTargetCooldown(
								displayEmailNormalized,
								retryAfterSeconds
							);
						} else {
							extendCooldown(retryAfterSeconds);
						}
					}
					const errorMessage = getEmailVerificationErrorMessage(
						result,
						t
					);
					if (
						result.message === 'email-verification-reauth-required'
					) {
						setIsShowingSent(false);
						setEmailInputError(null);
						setMessage(null);
						setCooldownErrorSurface(null);
						setCurrentPasswordError(errorMessage);
						return;
					}
					if (
						wasShowingSent &&
						(errorState?.has_active_link ?? hasActiveLink)
					) {
						setIsShowingSent(true);
						setEmailInputError(null);
						setMessage(isTargetCooldownError ? null : errorMessage);
						setCooldownErrorSurface(
							isTargetCooldownError ? 'message' : null
						);
					} else {
						setIsShowingSent(false);
						setEmailInputError(
							isTargetCooldownError ? null : errorMessage
						);
						setMessage(null);
						setCooldownErrorSurface(
							isTargetCooldownError ? 'input' : null
						);
					}
					return;
				}
				if (
					!checkCurrentAccountEmailVerificationAction({
						csrfToken,
						revision: expectedRevision,
						userId: user.id,
					})
				) {
					void refreshAccountStateFromInvalidation().catch(() => {});
					return;
				}
				isEditingEmailRef.current = false;
				targetCooldownEndsAtRef.current = 0;
				setTargetCooldown(null);
				setCooldownErrorSurface(null);
				applyState(result.data.email_verification);
				trackEvent.withoutInteractionCount(
					trackEvent.category.result,
					wasShowingSent
						? 'account.emailVerification.resendSucceeded'
						: 'account.emailVerification.sendSucceeded',
					'blocking-modal'
				);
				setIsShowingSent(true);
				setEmailInputError(null);
				setMessage(null);
				void publishAccountRuntimeInvalidation({
					reason: 'email-verification-changed',
					stateEpoch: user.state_epoch,
					userId: user.id,
				});
				void refreshAccountStateFromInvalidation().catch(() => {});
			})
			.catch(() => {
				trackEvent.withoutInteractionCount(
					trackEvent.category.error,
					wasShowingSent
						? 'account.emailVerification.resendFailed'
						: 'account.emailVerification.sendFailed',
					'blocking-modal'
				);
				if (
					checkCurrentAccountEmailVerificationAction({
						csrfToken,
						revision: expectedRevision,
						userId: user.id,
					})
				) {
					setCooldownErrorSurface(null);
					if (wasShowingSent) {
						setMessage(t('emailVerification.error.unknown'));
					} else {
						setEmailInputError(
							t('emailVerification.error.unknown')
						);
					}
				}
			})
			.finally(() => {
				setIsSubmitting(false);
			});
	}, [
		applyState,
		clearReauthentication,
		csrfToken,
		currentPassword,
		displayEmail,
		displayEmailNormalized,
		extendCooldown,
		extendTargetCooldown,
		hasActiveLink,
		isShowingSent,
		isSubmitDisabled,
		locale,
		sendRequiresReauthentication,
		t,
		user,
	]);

	const handleSendSubmit = useCallback(
		(event: SyntheticEvent<HTMLFormElement>) => {
			event.preventDefault();
			handleSend();
		},
		[handleSend]
	);

	const handlePasskeyReauthentication = useCallback(() => {
		if (csrfToken === null || user === null) {
			return;
		}
		trackEvent(
			trackEvent.category.click,
			'account.emailVerification.reauthenticate',
			'blocking-modal'
		);
		const expectedRevision = user.email_verification.revision;
		setCurrentPasswordError(null);
		void reauthenticateWithPasskey()
			.then((result) => {
				if (result.status === 'ok') {
					return;
				}
				if (
					handleUnauthorizedAccountActionError(result, {
						expectedCsrfToken: csrfToken,
						expectedUserId: user.id,
					})
				) {
					return;
				}
				if (
					checkCurrentAccountEmailVerificationAction({
						csrfToken,
						revision: expectedRevision,
						userId: user.id,
					})
				) {
					setCurrentPasswordError(
						t('emailVerification.error.reauth')
					);
				}
			})
			.catch(() => {
				if (
					checkCurrentAccountEmailVerificationAction({
						csrfToken,
						revision: expectedRevision,
						userId: user.id,
					})
				) {
					setCurrentPasswordError(
						t('emailVerification.error.reauth')
					);
				}
			});
	}, [csrfToken, reauthenticateWithPasskey, t, user]);

	const handleChangeEmail = useCallback(() => {
		if (isSubmitting || user === null) {
			return;
		}
		trackEvent(
			trackEvent.category.click,
			pendingEmail === null
				? 'account.emailVerification.openChange'
				: 'account.emailVerification.cancelPending',
			'blocking-modal'
		);
		if (pendingEmail === null) {
			isEditingEmailRef.current = true;
			hasUserEditedFormRef.current = true;
			setIsShowingSent(false);
			setEmail('');
			setEmailInputError(null);
			setMessage(null);
			setCooldownErrorSurface(null);
			return;
		}
		if (csrfToken === null) {
			setMessage(t('emailVerification.error.unknown'));
			return;
		}

		const expectedRevision = user.email_verification.revision;
		statusRequestIdRef.current += 1;
		setIsSubmitting(true);
		setEmailInputError(null);
		setMessage(null);
		setCooldownErrorSurface(null);
		void cancelEmailVerification(csrfToken)
			.then((result) => {
				if (result.status === 'error') {
					if (
						handleUnauthorizedAccountActionError(result, {
							expectedCsrfToken: csrfToken,
							expectedUserId: user.id,
						})
					) {
						return;
					}
					if (
						!checkCurrentAccountEmailVerificationAction({
							csrfToken,
							revision: expectedRevision,
							userId: user.id,
						})
					) {
						void refreshAccountStateFromInvalidation().catch(
							() => {}
						);
						return;
					}
					setMessage(getEmailVerificationErrorMessage(result, t));
					return;
				}
				if (
					!checkCurrentAccountEmailVerificationAction({
						csrfToken,
						revision: expectedRevision,
						userId: user.id,
					})
				) {
					void refreshAccountStateFromInvalidation().catch(() => {});
					return;
				}
				isEditingEmailRef.current = true;
				applyState(result.data.email_verification);
				setIsShowingSent(false);
				setEmail('');
				void publishAccountRuntimeInvalidation({
					reason: 'email-verification-changed',
					stateEpoch: user.state_epoch,
					userId: user.id,
				});
				void refreshAccountStateFromInvalidation().catch(() => {});
			})
			.catch(() => {
				if (
					checkCurrentAccountEmailVerificationAction({
						csrfToken,
						revision: expectedRevision,
						userId: user.id,
					})
				) {
					setMessage(t('emailVerification.error.unknown'));
				}
			})
			.finally(() => {
				setIsSubmitting(false);
			});
	}, [applyState, csrfToken, isSubmitting, pendingEmail, t, user]);

	const handleContinue = useCallback(() => {
		if (isSubmitting) {
			return;
		}
		trackEvent(
			trackEvent.category.click,
			'account.emailVerification.continue',
			'blocking-modal'
		);
		statusRequestIdRef.current += 1;
		setIsSubmitting(true);
		void refreshAccountStateFromInvalidation()
			.then(() => {
				const latestUser = accountStore.shared.user.get();
				if (
					user === null ||
					latestUser?.id !== user.id ||
					latestUser.email_verification.status !== 'verified'
				) {
					setMessage(t('emailVerification.error.unknown'));
					return;
				}
				wasOpenRef.current = false;
				setIsShowingSuccess(false);
				setIsShowingSent(false);
				setState(null);
				setMessage(null);
				accountStore.acknowledgeEmailVerificationGate({
					revision: latestUser.email_verification.revision,
					userId: latestUser.id,
				});
				void publishAccountRuntimeInvalidation({
					emailVerificationRevision:
						latestUser.email_verification.revision,
					reason: 'email-verification-acknowledged',
					stateEpoch: latestUser.state_epoch,
					userId: latestUser.id,
				});
			})
			.catch(() => {
				setMessage(t('emailVerification.error.unknown'));
			})
			.finally(() => {
				setIsSubmitting(false);
			});
	}, [isSubmitting, t, user]);

	const handleLogout = useCallback(() => {
		trackEvent(
			trackEvent.category.click,
			'account.emailVerification.logout',
			'blocking-modal'
		);
		setIsSubmitting(true);
		void executeAccountLogoutWorkspace({
			action: 'current',
			discardUnsyncedChanges: true,
			expected: captureAccountWorkspace(),
		})
			.then((completion) => {
				if (completion === 'guest' || completion === 'ready') {
					return;
				}
				if (typeof completion === 'object') {
					setMessage(completion.message);
				}
			})
			.catch(() => {
				setMessage(t('emailVerification.error.unknown'));
			})
			.finally(() => {
				setIsSubmitting(false);
			});
	}, [t]);

	const handleDeleteAccount = useCallback(() => {
		trackEvent(
			trackEvent.category.click,
			'account.emailVerification.deleteAccount',
			'blocking-modal'
		);
		setIsSubmitting(true);
		void executeActiveAccountDeletionWorkspace(captureAccountWorkspace())
			.then((completion) => {
				if (completion === 'guest') {
					accountStore.syncEmailVerificationGate();
				}
			})
			.catch(() => {
				setMessage(t('emailVerification.error.unknown'));
			})
			.finally(() => {
				setIsSubmitting(false);
			});
	}, [t]);

	const sentCooldownSeconds = Math.max(
		cooldownSeconds,
		currentTargetCooldownSeconds
	);
	const isTargetCooldownEffective =
		currentTargetCooldownSeconds > 0 &&
		currentTargetCooldownSeconds >= cooldownSeconds;
	const sentSeconds = Math.max(1, sentCooldownSeconds);
	const targetCooldownMessage =
		currentTargetCooldownSeconds > 0
			? t('emailVerification.error.targetCooldown', {
					seconds: currentTargetCooldownSeconds,
				})
			: null;
	const inputErrorMessage =
		currentTargetCooldownSeconds > 0
			? targetCooldownMessage
			: emailInputError;
	const visibleMessage =
		cooldownErrorSurface === 'message' ? targetCooldownMessage : message;
	const statusCopy = useMemo(() => {
		if (isShowingSuccess) {
			return t('emailVerification.success.title');
		}
		if (isShowingSent) {
			return t('emailVerification.send.waitingTitle');
		}
		return t('emailVerification.send.title');
	}, [isShowingSent, isShowingSuccess, t]);
	const verificationStateMotionKey = isShowingSuccess
		? 'email-verification-success'
		: isShowingSent
			? 'email-verification-sent'
			: 'email-verification-form';

	if (user === null) {
		return (
			<CoordinatedModal
				aria-label={t('emailVerification.send.title')}
				coordination={EMAIL_VERIFICATION_MODAL_COORDINATION}
				isOpen={false}
			>
				<div />
			</CoordinatedModal>
		);
	}

	return (
		<CoordinatedModal
			aria-label={statusCopy}
			classNames={ACCOUNT_MODAL_CLASS_NAMES}
			coordination={EMAIL_VERIFICATION_MODAL_COORDINATION}
			hideCloseButton
			isDismissable={false}
			isKeyboardDismissDisabled
			isOpen={isOpen}
			scrollMode="mask"
		>
			<div ref={setActionsPortalContainer} className="space-y-4 px-1.5">
				<Heading
					as="h2"
					classNames={{ subTitle: '!-mt-3' }}
					isFirst
					subTitle={
						isShowingSuccess
							? t('emailVerification.success.subtitle')
							: t('emailVerification.send.subtitle', {
									shortName,
								})
					}
				>
					{statusCopy}
				</Heading>

				<div
					className={
						isShowingSuccess
							? 'grid gap-4'
							: 'grid gap-4 lg:grid-cols-[minmax(0,1fr)_18rem]'
					}
				>
					<div className="min-w-0 space-y-4">
						<AccountProfileSummary
							accountStatusDescription={t(
								isShowingSuccess
									? 'emailVerification.status.emailVerified'
									: 'emailVerification.status.unverified'
							)}
							accountStatusMessage={
								isShowingSuccess ? 'verified' : 'unverified'
							}
							isAccountSyncWarning={false}
							isMessageSuccess={isShowingSuccess}
							passwordMustChange={false}
							showAccountSyncStatus={false}
							user={user}
						/>
						<AccountPanel className="min-w-0 space-y-4">
							<div>
								<AccountPanelTitle icon={faEnvelope}>
									{t('emailVerification.accountPanel.title')}
								</AccountPanelTitle>
								<AccountCollapseMotion
									motionKey={verificationStateMotionKey}
								>
									{isShowingSuccess ? (
										<div className="space-y-3 rounded-medium border border-success/20 bg-success/10 p-3 text-success-700 dark:text-success">
											<div className="flex items-start gap-3">
												<FontAwesomeIcon
													icon={faCircleCheck}
													className="mt-1 w-4 shrink-0"
												/>
												<p className="text-small leading-6">
													{t(
														'emailVerification.success.body'
													)}
												</p>
											</div>
											<Button
												fullWidth
												color="primary"
												isDisabled={isSubmitting}
												isLoading={isSubmitting}
												variant="flat"
												onPress={handleContinue}
											>
												{t(
													'emailVerification.success.action',
													{ shortName }
												)}
											</Button>
										</div>
									) : isShowingSent ? (
										<div className="space-y-3">
											<div>
												<p className="text-tiny text-foreground-500">
													{t(
														'emailVerification.accountPanel.pendingEmail'
													)}
												</p>
												<p className="mt-1 break-all text-small font-medium text-foreground-700">
													{pendingEmail ??
														displayEmail}
												</p>
												<p className="mt-1 text-tiny leading-5 text-foreground-500">
													{t(
														'emailVerification.accountPanel.pendingNotice'
													)}
												</p>
											</div>
											<div className="flex flex-wrap-reverse gap-2 sm:justify-end [&>button]:grow [&>button]:basis-0 sm:[&>button]:grow-0 sm:[&>button]:basis-auto">
												<Button
													color="default"
													isDisabled={isSubmitting}
													isLoading={isSubmitting}
													startContent={
														isSubmitting ? null : (
															<FontAwesomeIcon
																icon={faPen}
																className="w-4"
															/>
														)
													}
													variant="flat"
													onPress={handleChangeEmail}
												>
													{t(
														'emailVerification.send.changeEmail'
													)}
												</Button>
												<Button
													color="primary"
													isDisabled={
														isSubmitDisabled
													}
													isLoading={isSubmitting}
													startContent={
														isSubmitting ? null : (
															<FontAwesomeIcon
																icon={faRotate}
																className="w-4"
															/>
														)
													}
													variant="flat"
													onPress={handleSend}
												>
													{sentCooldownSeconds > 0
														? isTargetCooldownEffective
															? t(
																	'emailVerification.accountPanel.targetCooldownAction',
																	{
																		seconds:
																			sentSeconds,
																	}
																)
															: t(
																	'emailVerification.accountPanel.resendCountdown',
																	{
																		seconds:
																			sentSeconds,
																	}
																)
														: t(
																'emailVerification.send.resend'
															)}
												</Button>
											</div>
										</div>
									) : (
										<form
											className="space-y-3"
											onSubmit={handleSendSubmit}
										>
											<Input
												autoComplete="email"
												description={
													deliveryEmail !== null &&
													deliveryEmail.value.toLowerCase() !==
														displayEmail.toLowerCase()
														? t(
																'emailVerification.input.deliveryAddress',
																{
																	email: deliveryEmail.value,
																}
															)
														: t(
																'emailVerification.input.description'
															)
												}
												errorMessage={
													isEmailInvalid
														? t(
																'emailVerification.error.emailInvalid'
															)
														: (inputErrorMessage ??
															undefined)
												}
												isInvalid={
													isEmailInvalid ||
													inputErrorMessage !== null
												}
												label={t(
													'emailVerification.input.label'
												)}
												placeholder={t(
													'emailVerification.input.placeholder'
												)}
												startContent={
													<FontAwesomeIcon
														icon={faEnvelope}
														className="w-3.5 text-default-400"
													/>
												}
												type="email"
												value={email}
												validationBehavior="aria"
												onValueChange={(value) => {
													isEditingEmailRef.current = true;
													hasUserEditedFormRef.current = true;
													setEmail(value);
													setEmailInputError(null);
													setCurrentPasswordError(
														null
													);
													setMessage(null);
													setCooldownErrorSurface(
														null
													);
												}}
											/>
											{sendRequiresReauthentication ? (
												hasPassword ? (
													<Input
														autoComplete="current-password"
														description={t(
															'emailVerification.accountPanel.passwordDescription'
														)}
														errorMessage={
															currentPasswordError ??
															undefined
														}
														isInvalid={
															currentPasswordError !==
															null
														}
														label={tAccount(
															'account.manager.field.currentPassword'
														)}
														placeholder={tAccount(
															'account.manager.profile.currentPasswordPlaceholder'
														)}
														startContent={
															<FontAwesomeIcon
																icon={faKey}
																className="w-3.5 text-default-400"
															/>
														}
														type="password"
														value={currentPassword}
														onValueChange={(
															value
														) => {
															hasUserEditedFormRef.current = true;
															setCurrentPassword(
																value
															);
															setCurrentPasswordError(
																null
															);
														}}
													/>
												) : hasPasskeyReauthenticated ? null : (
													<div className="space-y-2">
														<Button
															fullWidth
															color="primary"
															isLoading={
																isPasskeyLoading
															}
															type="button"
															variant="flat"
															onPress={
																handlePasskeyReauthentication
															}
														>
															{t(
																'emailVerification.reauth.button'
															)}
														</Button>
														{currentPasswordError ===
														null ? null : (
															<p
																aria-live="assertive"
																className="text-tiny leading-5 text-danger-600 dark:text-danger"
																role="alert"
															>
																{
																	currentPasswordError
																}
															</p>
														)}
													</div>
												)
											) : null}
											<Button
												fullWidth
												color="primary"
												isDisabled={isSubmitDisabled}
												isLoading={isSubmitting}
												startContent={
													isSubmitting ? null : (
														<FontAwesomeIcon
															icon={faEnvelope}
															className="w-4"
														/>
													)
												}
												type="submit"
												variant="flat"
											>
												{sentCooldownSeconds > 0
													? isTargetCooldownEffective
														? t(
																'emailVerification.accountPanel.targetCooldownAction',
																{
																	seconds:
																		sentCooldownSeconds,
																}
															)
														: t(
																'emailVerification.accountPanel.resendCountdown',
																{
																	seconds:
																		sentCooldownSeconds,
																}
															)
													: t(
															'emailVerification.send.action'
														)}
											</Button>
										</form>
									)}
								</AccountCollapseMotion>

								<AccountCollapseMotion motionKey="email-verification-error">
									{visibleMessage === null ? null : (
										<p
											aria-live="assertive"
											className="mt-3 flex items-start gap-2 rounded-small bg-danger/10 px-3 py-2 text-small leading-5 text-danger-700 dark:text-danger"
											role="alert"
										>
											<span className="flex h-5 w-4 shrink-0 items-center justify-center">
												<FontAwesomeIcon
													icon={faTriangleExclamation}
													className="w-4"
												/>
											</span>
											{visibleMessage}
										</p>
									)}
								</AccountCollapseMotion>
							</div>
						</AccountPanel>
					</div>

					{!isShowingSuccess && (
						<AccountPanel className="flex min-w-0 flex-col gap-3">
							<div className="space-y-3">
								<AccountPanelTitle
									className="mb-0"
									icon={faShieldHalved}
								>
									{t('emailVerification.send.reasonTitle')}
								</AccountPanelTitle>
								<p className="text-small leading-6 text-foreground-600">
									{t('emailVerification.send.reason')}
								</p>
								<p className="text-tiny leading-5 text-foreground-500">
									{t('emailVerification.send.privacy')}
									{locale === 'en' || locale === 'ko'
										? ' '
										: ''}
									{t('emailVerification.send.contact')}
									<AccountSupportLink
										className="text-tiny leading-4"
										eventContext="email-verification"
									/>
								</p>
							</div>

							<div>
								<div className="grid gap-2 border-t border-default-200/70 pt-3">
									<AccountConfirmButton
										buttonLabel={tAccount(
											'account.manager.ui.logout'
										)}
										color="default"
										confirmLabel={tAccount(
											'account.workspace.session.confirmExit'
										)}
										icon={faArrowRightFromBracket}
										isDisabled={isSubmitting}
										isLoading={isSubmitting}
										isOpen={isLogoutConfirmOpen}
										{...(actionsPortalContainer === null
											? {}
											: {
													portalContainer:
														actionsPortalContainer,
												})}
										size="sm"
										onCancel={() => {
											setIsLogoutConfirmOpen(false);
										}}
										onConfirm={() => {
											setIsLogoutConfirmOpen(false);
											handleLogout();
										}}
										onOpenChange={setIsLogoutConfirmOpen}
									/>
									<AccountConfirmButton
										buttonLabel={tAccount(
											'account.manager.danger.deleteAccount'
										)}
										color="danger"
										confirmLabel={tAccount(
											'account.manager.danger.deleteAccountConfirm'
										)}
										icon={faTrash}
										isDisabled={isSubmitting}
										isLoading={isSubmitting}
										isOpen={isDeleteConfirmOpen}
										{...(actionsPortalContainer === null
											? {}
											: {
													portalContainer:
														actionsPortalContainer,
												})}
										size="sm"
										onCancel={() => {
											setIsDeleteConfirmOpen(false);
										}}
										onConfirm={() => {
											setIsDeleteConfirmOpen(false);
											handleDeleteAccount();
										}}
										onOpenChange={setIsDeleteConfirmOpen}
									/>
								</div>
							</div>
						</AccountPanel>
					)}
				</div>
			</div>
		</CoordinatedModal>
	);
});
