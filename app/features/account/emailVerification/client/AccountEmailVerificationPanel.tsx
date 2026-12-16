'use client';

import {
	faEnvelope,
	faKey,
	faPaperPlane,
	faPen,
	faRotate,
	faTrash,
	faXmark,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
	type SyntheticEvent,
	memo,
	useCallback,
	useEffect,
	useRef,
	useState,
} from 'react';

import Button from '@/design/ui/components/button';
import Input from '@/design/ui/components/input';

import {
	getEmailIdentity,
	normalizeEmail,
} from '@/domain/account/emailAddress';

import { publishAccountRuntimeInvalidation } from '@/features/account/client/accountRuntimeInvalidation';
import {
	cancelEmailVerification,
	fetchEmailVerificationStatus,
	removeEmailVerification,
	sendEmailVerification,
} from '@/features/account/client/api';
import AccountConfirmButton from '@/features/account/client/components/AccountConfirmButton';
import {
	AccountCollapseMotion,
	AccountInputIcon,
	AccountPanel,
	AccountPanelTitle,
} from '@/features/account/client/components/accountManager/accountPanelLayout';
import { handleUnauthorizedAccountActionError } from '@/features/account/client/components/accountManager/controller';
import { getAccountClientErrorMessage } from '@/features/account/client/errorMessage';
import { accountMessages } from '@/features/account/client/messages';
import { refreshAccountStateFromInvalidation } from '@/features/account/client/session';
import { accountStore } from '@/features/account/client/state/accountStore';
import type {
	IAccountEmailVerificationState,
	IAccountUserProfile,
} from '@/features/account/contracts';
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
	checkEmailVerificationSendRequiresReauthentication,
	checkEmailVerificationTargetIsVerifiedEmail,
} from '@/features/account/emailVerification/sendPolicy';
import { trackEvent } from '@/features/analytics/client/trackEvent';

import { useI18n } from '@/shared/i18n/useI18n';

interface IProps {
	csrfToken: string | null;
	hasPassword: boolean;
	user: IAccountUserProfile;
}

interface ITargetCooldown {
	email: string;
	endsAt: number;
	seconds: number;
}

export default memo<IProps>(function AccountEmailVerificationPanel({
	csrfToken,
	hasPassword,
	user,
}) {
	const { locale, t } = useI18n(emailVerificationMessages);
	const { t: tAccount } = useI18n(accountMessages);
	const [state, setState] = useState(() =>
		createEmailVerificationStateFromUser({ enabled: false, user })
	);
	const [email, setEmail] = useState(
		user.email_verification.pending_email ?? ''
	);
	const [emailInputError, setEmailInputError] = useState<string | null>(null);
	const [currentPassword, setCurrentPassword] = useState('');
	const [currentPasswordError, setCurrentPasswordError] = useState<
		string | null
	>(null);
	const [message, setMessage] = useState<string | null>(null);
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [isChanging, setIsChanging] = useState(false);
	const [isCancelOpen, setIsCancelOpen] = useState(false);
	const [isRemoving, setIsRemoving] = useState(false);
	const [targetCooldown, setTargetCooldown] =
		useState<ITargetCooldown | null>(null);
	const statusRequestIdRef = useRef(0);
	const hasUserEditedEmailRef = useRef(false);
	const synchronizedUserRef = useRef<{
		revision: number;
		userId: string;
	} | null>(null);
	const latestUserRef = useRef(user);
	latestUserRef.current = user;
	const {
		clearReauthentication,
		isLoading: isPasskeyLoading,
		isReauthenticated: hasPasskeyReauthenticated,
		reauthenticate: reauthenticateWithPasskey,
	} = useEmailVerificationReauthentication(csrfToken);

	const extendTargetCooldown = useCallback(
		(emailValue: string, seconds: number) => {
			const normalizedEmail = getEmailIdentity(emailValue);
			if (!normalizedEmail || seconds <= 0) {
				return;
			}
			const endsAt = Date.now() + seconds * 1000;
			setTargetCooldown((current) =>
				current?.email === normalizedEmail && current.endsAt >= endsAt
					? current
					: { email: normalizedEmail, endsAt, seconds }
			);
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
				hasUserEditedEmailRef.current = false;
				setEmail(nextState.pending_email ?? '');
				setCurrentPassword('');
				setCurrentPasswordError(null);
				clearReauthentication();
			}
			if (nextState.status === 'verified') {
				setTargetCooldown(null);
			} else if (
				nextState.pending_email !== null &&
				nextState.target_cooldown_seconds_remaining > 0
			) {
				extendTargetCooldown(
					nextState.pending_email,
					nextState.target_cooldown_seconds_remaining
				);
			}
		},
		[clearReauthentication, extendTargetCooldown]
	);

	useEffect(() => {
		const latestUser = latestUserRef.current;
		const previous = synchronizedUserRef.current;
		synchronizedUserRef.current = {
			revision: latestUser.email_verification.revision,
			userId: latestUser.id,
		};
		if (previous?.userId !== latestUser.id) {
			hasUserEditedEmailRef.current = false;
			applyState(
				createEmailVerificationStateFromUser({
					enabled: false,
					user: latestUser,
				})
			);
		} else if (
			previous.revision !== latestUser.email_verification.revision
		) {
			const profile = latestUser.email_verification;
			const cooldownSeconds = createEmailVerificationStateFromUser({
				enabled: false,
				user: latestUser,
			}).cooldown_seconds_remaining;
			setState((current) => ({
				...current,
				...profile,
				cooldown_seconds_remaining: Math.max(
					current.cooldown_seconds_remaining,
					cooldownSeconds
				),
			}));
			setEmail(profile.pending_email ?? '');
			setCurrentPassword('');
			setCurrentPasswordError(null);
			clearReauthentication();
			hasUserEditedEmailRef.current = false;
			if (profile.status === 'verified') {
				setIsChanging(false);
				setIsRemoving(false);
				setTargetCooldown(null);
			}
		}
		const expectedRevision = latestUser.email_verification.revision;
		const requestId = statusRequestIdRef.current + 1;
		statusRequestIdRef.current = requestId;
		void fetchEmailVerificationStatus(latestUser.id)
			.then((result) => {
				if (result.status === 'error') {
					if (
						shouldRefreshAccountAfterEmailVerificationStatusError(
							result
						)
					) {
						void refreshAccountStateFromInvalidation().catch(
							() => {}
						);
					}
				} else if (
					requestId === statusRequestIdRef.current &&
					latestUserRef.current.email_verification.revision ===
						expectedRevision
				) {
					applyState(result.data.email_verification, {
						preserveDraft: hasUserEditedEmailRef.current,
					});
				}
			})
			.catch(() => {});
	}, [
		applyState,
		clearReauthentication,
		user.email_verification.revision,
		user.id,
	]);

	useEffect(() => {
		if (state.cooldown_seconds_remaining <= 0) {
			return;
		}
		const interval = setInterval(() => {
			setState((current) => ({
				...current,
				cooldown_seconds_remaining: Math.max(
					0,
					current.cooldown_seconds_remaining - 1
				),
			}));
		}, 1000);

		return () => {
			clearInterval(interval);
		};
	}, [state.cooldown_seconds_remaining]);

	const targetCooldownEndsAt = targetCooldown?.endsAt ?? 0;
	useEffect(() => {
		if (targetCooldownEndsAt <= 0) {
			return;
		}
		const update = () => {
			setTargetCooldown((current) => {
				if (current === null) {
					return null;
				}
				const seconds = Math.max(
					0,
					Math.ceil((current.endsAt - Date.now()) / 1000)
				);
				return seconds === 0 ? null : { ...current, seconds };
			});
		};
		update();
		const interval = setInterval(update, 1000);
		return () => {
			clearInterval(interval);
		};
	}, [targetCooldownEndsAt]);

	const refresh = useCallback(async () => {
		await refreshAccountStateFromInvalidation();
		const requestId = statusRequestIdRef.current + 1;
		statusRequestIdRef.current = requestId;
		const result = await fetchEmailVerificationStatus(user.id);
		if (result.status === 'error') {
			if (shouldRefreshAccountAfterEmailVerificationStatusError(result)) {
				void refreshAccountStateFromInvalidation().catch(() => {});
			}
		} else if (
			requestId === statusRequestIdRef.current &&
			accountStore.shared.user.get()?.id === user.id
		) {
			applyState(result.data.email_verification, {
				preserveDraft: hasUserEditedEmailRef.current,
			});
		}
	}, [applyState, user.id]);

	const submitEmail = useCallback(
		(emailValue: string, wasResend = false) => {
			const normalizedEmail = emailValue.trim();
			if (csrfToken === null || isSubmitting || normalizedEmail === '') {
				return;
			}
			const expectedRevision = user.email_verification.revision;
			const normalizedTargetEmail =
				getEmailIdentity(normalizedEmail) ?? normalizedEmail;
			const targetIsVerifiedEmail =
				checkEmailVerificationTargetIsVerifiedEmail({
					emailNormalized: normalizedTargetEmail,
					verifiedEmailNormalized: state.verified_email,
				});
			const requiresReauthentication =
				!targetIsVerifiedEmail &&
				checkEmailVerificationSendRequiresReauthentication({
					emailNormalized: normalizedTargetEmail,
					hasActiveLink: state.has_active_link,
					pendingEmailNormalized: state.pending_email,
				});
			statusRequestIdRef.current += 1;
			setIsSubmitting(true);
			setEmailInputError(null);
			setCurrentPasswordError(null);
			setMessage(null);
			void sendEmailVerification(
				{
					email: normalizedEmail,
					...(requiresReauthentication && currentPassword !== ''
						? { current_password: currentPassword }
						: {}),
				},
				csrfToken
			)
				.then((result) => {
					if (result.status === 'error') {
						trackEvent.withoutInteractionCount(
							trackEvent.category.error,
							wasResend
								? 'account.emailVerification.resendFailed'
								: 'account.emailVerification.sendFailed',
							`account-panel:${result.message}`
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
						if (result.data?.['email_verification'] !== undefined) {
							applyState(
								result.data[
									'email_verification'
								] as IAccountEmailVerificationState
							);
						}
						if (
							result.message ===
							'email-verification-reauth-required'
						) {
							clearReauthentication();
							void refresh().catch(() => {});
						}
						setEmail(normalizedEmail);
						const retryAfterSeconds =
							getEmailVerificationRetryAfterSeconds(result);
						if (retryAfterSeconds > 0) {
							if (
								result.message ===
								'email-verification-target-cooldown'
							) {
								extendTargetCooldown(
									normalizedEmail,
									retryAfterSeconds
								);
							} else {
								setState((current) => ({
									...current,
									cooldown_seconds_remaining:
										retryAfterSeconds,
								}));
							}
						}
						const errorMessage = getEmailVerificationErrorMessage(
							result,
							t
						);
						if (
							result.message ===
							'email-verification-reauth-required'
						) {
							setCurrentPasswordError(errorMessage);
							setEmailInputError(null);
						} else {
							setEmailInputError(errorMessage);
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
						void refreshAccountStateFromInvalidation().catch(
							() => {}
						);
						return;
					}
					applyState(result.data.email_verification);
					trackEvent.withoutInteractionCount(
						trackEvent.category.result,
						wasResend
							? 'account.emailVerification.resendSucceeded'
							: 'account.emailVerification.sendSucceeded',
						'account-panel'
					);
					setIsChanging(false);
					setEmailInputError(null);
					setMessage(null);
					void publishAccountRuntimeInvalidation({
						reason: 'email-verification-changed',
						stateEpoch: user.state_epoch,
						userId: user.id,
					});
					void refresh().catch(() => {});
				})
				.catch(() => {
					trackEvent.withoutInteractionCount(
						trackEvent.category.error,
						wasResend
							? 'account.emailVerification.resendFailed'
							: 'account.emailVerification.sendFailed',
						'account-panel'
					);
					if (
						checkCurrentAccountEmailVerificationAction({
							csrfToken,
							revision: expectedRevision,
							userId: user.id,
						})
					) {
						setEmailInputError(
							t('emailVerification.error.unknown')
						);
					}
				})
				.finally(() => {
					setIsSubmitting(false);
				});
		},
		[
			applyState,
			clearReauthentication,
			csrfToken,
			currentPassword,
			extendTargetCooldown,
			isSubmitting,
			locale,
			refresh,
			state.has_active_link,
			state.pending_email,
			state.verified_email,
			t,
			user,
		]
	);

	const handleSend = useCallback(() => {
		trackEvent(
			trackEvent.category.click,
			isChanging
				? 'account.emailVerification.openChange'
				: 'account.emailVerification.send',
			'account-panel'
		);
		submitEmail(email);
	}, [email, isChanging, submitEmail]);

	const handleSubmit = useCallback(
		(event: SyntheticEvent<HTMLFormElement>) => {
			event.preventDefault();
			handleSend();
		},
		[handleSend]
	);

	const handleResend = useCallback(() => {
		if (state.pending_email !== null) {
			trackEvent(
				trackEvent.category.click,
				'account.emailVerification.resend',
				'account-panel'
			);
			submitEmail(state.pending_email, true);
		}
	}, [state.pending_email, submitEmail]);

	const handleCancelPending = useCallback(() => {
		if (csrfToken === null) {
			return;
		}
		trackEvent(
			trackEvent.category.click,
			'account.emailVerification.cancelPending',
			'account-panel'
		);
		const expectedRevision = user.email_verification.revision;
		statusRequestIdRef.current += 1;
		setIsSubmitting(true);
		setEmailInputError(null);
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
				applyState(result.data.email_verification);
				setMessage(null);
				void publishAccountRuntimeInvalidation({
					reason: 'email-verification-changed',
					stateEpoch: user.state_epoch,
					userId: user.id,
				});
				void refresh().catch(() => {});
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
	}, [applyState, csrfToken, refresh, t, user]);

	const handleRemove = useCallback(() => {
		if (csrfToken === null) {
			return;
		}
		trackEvent(
			trackEvent.category.click,
			'account.emailVerification.remove',
			'account-panel'
		);
		const expectedRevision = user.email_verification.revision;
		statusRequestIdRef.current += 1;
		setIsSubmitting(true);
		setEmailInputError(null);
		setCurrentPasswordError(null);
		setMessage(null);
		void removeEmailVerification(csrfToken, currentPassword || undefined)
			.then((result) => {
				if (result.status === 'error') {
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
					setCurrentPasswordError(
						getEmailVerificationErrorMessage(result, t)
					);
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
				applyState(result.data.email_verification);
				setIsRemoving(false);
				void publishAccountRuntimeInvalidation({
					reason: 'email-verification-changed',
					stateEpoch: user.state_epoch,
					userId: user.id,
				});
				void refresh().catch(() => {});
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
						t('emailVerification.error.unknown')
					);
				}
			})
			.finally(() => {
				setIsSubmitting(false);
			});
	}, [applyState, csrfToken, currentPassword, locale, refresh, t, user]);

	const handlePasskeyReauthentication = useCallback(() => {
		if (csrfToken === null) {
			return;
		}
		trackEvent(
			trackEvent.category.click,
			'account.emailVerification.reauthenticate',
			'account-panel'
		);
		const expectedRevision = user.email_verification.revision;
		setCurrentPasswordError(null);
		setMessage(null);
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

	const hasVerifiedEmail = state.verified_email !== null;
	const hasPendingEmail = state.pending_email !== null;
	const hasActiveLink = state.has_active_link;
	const isUnverified = !hasVerifiedEmail;
	const deliveryEmail = normalizeEmail(email);
	const normalizedEmail =
		deliveryEmail?.normalized ?? email.trim().toLowerCase();
	const currentTargetCooldownSeconds =
		targetCooldown?.email === normalizedEmail ? targetCooldown.seconds : 0;
	const sendCooldownSeconds = Math.max(
		state.cooldown_seconds_remaining,
		currentTargetCooldownSeconds
	);
	const sendCooldownLabelSeconds = Math.max(1, sendCooldownSeconds);
	const sendRequiresReauthentication =
		!checkEmailVerificationTargetIsVerifiedEmail({
			emailNormalized: normalizedEmail,
			verifiedEmailNormalized: state.verified_email,
		}) &&
		checkEmailVerificationSendRequiresReauthentication({
			emailNormalized: normalizedEmail,
			hasActiveLink,
			pendingEmailNormalized: state.pending_email,
		});
	const hasSendReauthentication =
		!sendRequiresReauthentication ||
		hasPasskeyReauthenticated ||
		(hasPassword && currentPassword !== '');
	const canSend =
		csrfToken !== null &&
		email.trim() !== '' &&
		sendCooldownSeconds <= 0 &&
		hasSendReauthentication;
	const canRemove =
		hasPasskeyReauthenticated || (hasPassword && currentPassword !== '');
	const isPendingWithoutActiveLink = hasPendingEmail && !hasActiveLink;
	const shouldShowReauthentication =
		!hasVerifiedEmail ||
		isChanging ||
		isRemoving ||
		isPendingWithoutActiveLink;
	const shouldShowEmailInput =
		!hasVerifiedEmail || isChanging || isPendingWithoutActiveLink;
	const shouldShowVerificationForm =
		!hasPendingEmail || !hasActiveLink || isChanging || isRemoving;

	const content = (
		<>
			<div className="flex flex-wrap items-center justify-between gap-2">
				<AccountPanelTitle className="mb-0" icon={faEnvelope}>
					{t('emailVerification.accountPanel.title')}
				</AccountPanelTitle>
				<span
					aria-atomic="true"
					aria-live="polite"
					className={`max-w-28 shrink truncate rounded-full px-2 py-1 text-tiny leading-none sm:max-w-40 ${
						state.status === 'verified'
							? 'bg-success/15 text-success-700 dark:text-success'
							: 'bg-danger/15 text-danger-600 dark:text-danger'
					}`}
					role="status"
				>
					{state.status === 'verified'
						? t('emailVerification.status.emailVerified')
						: t('emailVerification.status.unverified')}
				</span>
			</div>

			<div className="mt-4 grid gap-2 text-small sm:grid-cols-2">
				<div className="sm:col-span-2">
					<p className="text-tiny text-foreground-500">
						{t('emailVerification.accountPanel.currentEmail')}
					</p>
					<p className="break-all font-medium">
						{state.verified_email ??
							t('emailVerification.accountPanel.none')}
					</p>
				</div>
				<AccountCollapseMotion
					className="sm:col-span-2"
					motionKey="email-verification-pending-email"
				>
					{isChanging ||
					isRemoving ||
					state.pending_email === null ? null : (
						<div>
							<div className="flex flex-wrap items-center justify-between gap-2">
								<p className="text-tiny text-foreground-500">
									{t(
										'emailVerification.accountPanel.pendingEmail'
									)}
								</p>
							</div>
							<p className="break-all font-medium">
								{state.pending_email}
							</p>
						</div>
					)}
				</AccountCollapseMotion>
			</div>

			<AccountCollapseMotion motionKey="email-verification-pending-actions">
				{!hasActiveLink ||
				isChanging ||
				isRemoving ||
				state.pending_email === null ? null : (
					<div className="mt-4">
						<div className="flex flex-wrap-reverse gap-2 [&>button]:grow [&>button]:basis-0">
							<AccountConfirmButton
								buttonLabel={t(
									'emailVerification.accountPanel.cancelPending'
								)}
								className="justify-center"
								color="default"
								confirmLabel={t(
									'emailVerification.accountPanel.cancelPending'
								)}
								fullWidth={false}
								icon={faXmark}
								isDisabled={isSubmitting}
								isLoading={isSubmitting}
								isOpen={isCancelOpen}
								onCancel={() => {
									setIsCancelOpen(false);
								}}
								onConfirm={() => {
									setIsCancelOpen(false);
									handleCancelPending();
								}}
								onOpenChange={setIsCancelOpen}
							/>
							<Button
								color="primary"
								isDisabled={
									sendCooldownSeconds > 0 || isSubmitting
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
								onPress={handleResend}
							>
								{sendCooldownSeconds > 0
									? t(
											'emailVerification.accountPanel.resendCountdown',
											{
												seconds:
													sendCooldownLabelSeconds,
											}
										)
									: t(
											'emailVerification.accountPanel.resend'
										)}
							</Button>
						</div>
					</div>
				)}
			</AccountCollapseMotion>

			{shouldShowVerificationForm ? (
				<form
					className="mt-4"
					onSubmit={(event) => {
						if (!isRemoving) {
							handleSubmit(event);
							return;
						}
						event.preventDefault();
						if (canRemove && !isSubmitting) {
							handleRemove();
						}
					}}
				>
					<AccountCollapseMotion motionKey="email-verification-editor">
						{shouldShowReauthentication ? (
							<div className="pb-3">
								{shouldShowEmailInput ? (
									<Input
										autoComplete="email"
										description={
											deliveryEmail !== null &&
											deliveryEmail.value.toLowerCase() !==
												email.trim().toLowerCase()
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
											emailInputError ?? undefined
										}
										isInvalid={emailInputError !== null}
										label={t(
											'emailVerification.input.label'
										)}
										placeholder={t(
											'emailVerification.input.placeholder'
										)}
										startContent={
											<AccountInputIcon
												icon={faEnvelope}
											/>
										}
										type="email"
										value={email}
										onValueChange={(value) => {
											hasUserEditedEmailRef.current = true;
											setEmail(value);
											setEmailInputError(null);
										}}
									/>
								) : null}
								{hasPassword ? (
									<div
										className={
											shouldShowEmailInput
												? 'pt-3'
												: undefined
										}
									>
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
												currentPasswordError !== null
											}
											label={tAccount(
												'account.manager.field.currentPassword'
											)}
											placeholder={tAccount(
												'account.manager.profile.currentPasswordPlaceholder'
											)}
											startContent={
												<AccountInputIcon
													icon={faKey}
												/>
											}
											type="password"
											value={currentPassword}
											onValueChange={(value) => {
												setCurrentPassword(value);
												setCurrentPasswordError(null);
											}}
										/>
									</div>
								) : hasPasskeyReauthenticated ? null : (
									<div
										className={
											shouldShowEmailInput
												? 'space-y-2 pt-3'
												: 'space-y-2'
										}
									>
										<Button
											fullWidth
											color="primary"
											isLoading={isPasskeyLoading}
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
												{currentPasswordError}
											</p>
										)}
									</div>
								)}
							</div>
						) : null}
					</AccountCollapseMotion>

					<div className="flex flex-wrap-reverse gap-2 [&>button]:grow [&>button]:basis-0">
						{isUnverified || isPendingWithoutActiveLink ? (
							<Button
								color="primary"
								isDisabled={!canSend || isSubmitting}
								isLoading={isSubmitting}
								startContent={
									isSubmitting ? null : (
										<FontAwesomeIcon
											icon={faPaperPlane}
											className="w-4"
										/>
									)
								}
								type="submit"
								variant="flat"
							>
								{sendCooldownSeconds > 0
									? t(
											'emailVerification.accountPanel.resendCountdown',
											{
												seconds:
													sendCooldownLabelSeconds,
											}
										)
									: t('emailVerification.accountPanel.send')}
							</Button>
						) : isChanging ? (
							<>
								<Button
									key="email-verification-cancel-change"
									disableRipple
									type="button"
									variant="flat"
									onPress={() => {
										trackEvent(
											trackEvent.category.click,
											'account.emailVerification.cancelChange',
											'account-panel'
										);
										setIsChanging(false);
										hasUserEditedEmailRef.current = false;
										setEmail(state.pending_email ?? '');
										setCurrentPassword('');
										setCurrentPasswordError(null);
										clearReauthentication();
									}}
								>
									{tAccount('account.manager.confirm.cancel')}
								</Button>
								<Button
									key="email-verification-send-change"
									color="primary"
									isDisabled={!canSend || isSubmitting}
									isLoading={isSubmitting}
									startContent={
										isSubmitting ? null : (
											<FontAwesomeIcon
												icon={faPaperPlane}
												className="w-4"
											/>
										)
									}
									type="submit"
									variant="flat"
								>
									{sendCooldownSeconds > 0
										? t(
												'emailVerification.accountPanel.resendCountdown',
												{
													seconds:
														sendCooldownLabelSeconds,
												}
											)
										: t(
												'emailVerification.accountPanel.send'
											)}
								</Button>
							</>
						) : isRemoving ? (
							<>
								<Button
									key="email-verification-cancel-remove"
									disableRipple
									isDisabled={isSubmitting}
									type="button"
									variant="flat"
									onPress={() => {
										trackEvent(
											trackEvent.category.click,
											'account.emailVerification.cancelRemove',
											'account-panel'
										);
										setIsRemoving(false);
										setCurrentPassword('');
										setCurrentPasswordError(null);
										clearReauthentication();
									}}
								>
									{tAccount('account.manager.confirm.cancel')}
								</Button>
								<Button
									key="email-verification-confirm-remove"
									color="danger"
									isDisabled={!canRemove || isSubmitting}
									isLoading={isSubmitting}
									startContent={
										isSubmitting ? null : (
											<FontAwesomeIcon
												icon={faTrash}
												className="w-4"
											/>
										)
									}
									type="submit"
									variant="flat"
								>
									{t(
										'emailVerification.accountPanel.removeConfirm'
									)}
								</Button>
							</>
						) : (
							<>
								<Button
									key="email-verification-remove"
									color="danger"
									startContent={
										<FontAwesomeIcon
											icon={faTrash}
											className="w-4"
										/>
									}
									type="button"
									variant="flat"
									onPress={() => {
										trackEvent(
											trackEvent.category.click,
											'account.emailVerification.startRemove',
											'account-panel'
										);
										setIsChanging(false);
										setIsRemoving(true);
										setCurrentPassword('');
										setCurrentPasswordError(null);
										clearReauthentication();
									}}
								>
									{t('emailVerification.accountPanel.remove')}
								</Button>
								<Button
									key="email-verification-change"
									startContent={
										<FontAwesomeIcon
											icon={faPen}
											className="w-4"
										/>
									}
									type="button"
									variant="flat"
									onPress={() => {
										trackEvent(
											trackEvent.category.click,
											'account.emailVerification.openChange',
											'account-panel'
										);
										setIsRemoving(false);
										setIsChanging(true);
										hasUserEditedEmailRef.current = true;
										setEmail('');
										setCurrentPassword('');
										setCurrentPasswordError(null);
										clearReauthentication();
									}}
								>
									{t('emailVerification.accountPanel.change')}
								</Button>
							</>
						)}
					</div>
				</form>
			) : null}

			<AccountCollapseMotion motionKey="email-verification-account-message">
				{message === null ? null : (
					<p
						aria-live="polite"
						className="mt-4 rounded-small bg-default-100 px-3 py-2 text-small text-foreground-600"
					>
						{message}
					</p>
				)}
			</AccountCollapseMotion>
		</>
	);

	return <AccountPanel>{content}</AccountPanel>;
});
