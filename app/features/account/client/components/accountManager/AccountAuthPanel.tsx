'use client';

import {
	faCheck,
	faFingerprint,
	faKey,
	faRightToBracket,
	faShieldHalved,
	faUser,
	faUserPlus,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { cn } from '@heroui/theme';
import { memo } from 'react';

import Button from '@/design/ui/components/button';
import Input from '@/design/ui/components/input';
import Link from '@/design/ui/components/link';

import { getAccountClientErrorMessage } from '@/features/account/client/errorMessage';
import { accountMessages } from '@/features/account/client/messages';
import { accountStore } from '@/features/account/client/state/accountStore';
import {
	NICKNAME_MAX_LENGTH,
	PASSWORD_MAX_LENGTH,
	PASSWORD_MIN_LENGTH,
	USERNAME_MAX_LENGTH,
	USERNAME_MIN_LENGTH,
} from '@/features/account/constants';
import { SITE_LINKS } from '@/features/appShell/links';

import { useI18n } from '@/shared/i18n/useI18n';
import { isChinaSurfaceLocale } from '@/shared/site/chinaSurfaces';

import {
	AccountAuthEntryMotion,
	AccountCollapseMotion,
	AccountInputIcon,
	AccountPanel,
	AccountPanelTitle,
} from './accountPanelLayout';
import {
	ACCOUNT_MANAGER_STATUS_LABEL_KEYS,
	type IAccountLoginSupportMessage,
} from './copy';
import { type IUseAccountAuthenticationResult } from './useAccountAuthentication';

const ACCOUNT_AUTH_PASSWORD_FORM_ID = 'account-auth-password-form';

interface IAccountAuthPanelProps extends IUseAccountAuthenticationResult {
	accountLoginSupportMessage: IAccountLoginSupportMessage | null;
	authCredentialErrorMessage: string | null;
	handleOpenLegalModal: () => void;
	isPasswordResetVisible: boolean;
	isSubmitting: boolean;
	openPasswordResetInNewTab: boolean;
	passwordDescription: string | undefined;
	registrationNicknameErrorMessage: string | null;
}

export default memo<IAccountAuthPanelProps>(function AccountAuthPanel({
	accountLoginSupportMessage,
	authCredentialErrorMessage,
	handleOpenLegalModal,
	isPasswordResetVisible,
	isSubmitting,
	openPasswordResetInNewTab,
	passwordDescription,
	registrationNicknameErrorMessage,
	...authentication
}) {
	const { locale, t } = useI18n(accountMessages);
	const isChinaSurface = isChinaSurfaceLocale(locale);

	const {
		authMode,
		authTermsCheckboxRef,
		canRegister,
		handleAuthCredentialInputFocus,
		handleAuthPasswordChange,
		handleAuthSubmit,
		handleAuthTermsAcceptedChange,
		handleAuthTermsLabelPointerDown,
		handleAuthUsernameChange,
		handleLoginModePress,
		handlePasskeyAuthEntryPress,
		handlePasswordAuthEntryPress,
		handleRegisterModePress,
		handleWebAuthnAccountRegistration,
		handleWebAuthnLogin,
		hasAcceptedAuthTerms,
		isPasskeyPreferredAuthAvailable,
		isPasskeyRegistrationPromptVisible,
		isRegistrationNicknameInvalid,
		isRegistrationPasswordInvalid,
		isSsoContext,
		isWebauthnAccountRegistrationPending,
		isWebauthnLoginPending,
		isWebauthnSlow,
		password,
		registrationNickname,
		setRegistrationNickname,
		shouldHighlightAuthTerms,
		shouldShowAuthTermsConfirmation,
		shouldShowPasskeyPrimaryAuth,
		username,
	} = authentication;

	const authTermsConfirmation = shouldShowAuthTermsConfirmation ? (
		<div
			className={cn(
				'flex flex-wrap items-center gap-x-1.5 gap-y-1 rounded-small px-1.5 py-1 text-tiny leading-5 text-foreground-500 transition-colors duration-200 motion-reduce:transition-none',
				{
					'bg-warning/10 ring-1 ring-inset ring-warning/20 dark:bg-warning/20 dark:ring-warning/40':
						shouldHighlightAuthTerms,
				}
			)}
		>
			<input
				id="account-auth-terms-confirmation"
				ref={authTermsCheckboxRef}
				checked={hasAcceptedAuthTerms}
				className="peer sr-only"
				type="checkbox"
				onChange={handleAuthTermsAcceptedChange}
			/>
			<label
				htmlFor="account-auth-terms-confirmation"
				className="group inline-flex shrink-0 cursor-pointer items-center rounded-small outline-none peer-focus-visible:ring-2 peer-focus-visible:ring-focus peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-background"
				onPointerDown={handleAuthTermsLabelPointerDown}
			>
				<span
					aria-hidden
					className={cn(
						'flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-small border transition-all duration-200 ease-out active:scale-90 motion-reduce:transition-none',
						hasAcceptedAuthTerms
							? 'border-primary bg-primary text-primary-foreground'
							: 'border-default-300 bg-transparent text-transparent group-hover:border-primary-400 group-active:border-primary-400'
					)}
				>
					<FontAwesomeIcon
						icon={faCheck}
						className={cn(
							'!h-2 !w-2 transition-transform duration-200 ease-out motion-reduce:transition-none',
							hasAcceptedAuthTerms ? 'scale-100' : 'scale-0'
						)}
					/>
				</span>
			</label>
			<span className="min-w-0 leading-5">
				<label
					htmlFor="account-auth-terms-confirmation"
					className="cursor-pointer rounded-small outline-none peer-focus-visible:ring-2 peer-focus-visible:ring-focus peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-background"
					onPointerDown={handleAuthTermsLabelPointerDown}
				>
					{t('account.manager.auth.termsPrefix')}
				</label>
				<Button
					disableRipple
					radius="none"
					size="sm"
					variant="light"
					className="h-auto min-h-0 min-w-0 overflow-visible p-0 align-baseline text-tiny leading-5 text-primary-600 data-[hover=true]:bg-transparent data-[pressed=true]:bg-transparent"
					onClick={handleOpenLegalModal}
				>
					<span className="group relative inline-block leading-5">
						{t('account.manager.auth.termsLink')}
						<span className="absolute bottom-0.5 left-1/2 h-px w-0 -translate-x-1/2 bg-current transition-width group-data-[focus-visible=true]:w-full group-data-[hover=true]:w-full motion-reduce:transition-none" />
					</span>
				</Button>
			</span>
		</div>
	) : null;

	const passwordErrorMessage = isRegistrationPasswordInvalid ? (
		t('account.passwordRule', {
			max: PASSWORD_MAX_LENGTH,
			min: PASSWORD_MIN_LENGTH,
		})
	) : authCredentialErrorMessage ===
	  null ? undefined : accountLoginSupportMessage === null ? (
		authCredentialErrorMessage
	) : (
		<>
			{accountLoginSupportMessage.messagePrefix}
			<Link
				isExternal
				showAnchorIcon
				animationUnderline={false}
				href={
					isChinaSurface
						? SITE_LINKS.qqGroup1.href
						: SITE_LINKS.githubIssues.href
				}
				title={accountLoginSupportMessage.supportLinkLabel}
				className="inline-link-underline text-tiny leading-4 [&>svg]:ml-0.5 [&>svg]:mr-0 [&>svg]:inline-block"
			>
				{accountLoginSupportMessage.supportLinkLabel}
			</Link>
		</>
	);
	const passwordResetLink =
		authMode === 'login' && isPasswordResetVisible ? (
			<Link
				href="/account/password-reset"
				className="inline-link-underline shrink-0 whitespace-nowrap text-tiny"
				animationUnderline={false}
				{...(openPasswordResetInNewTab
					? { rel: 'noopener noreferrer', target: '_blank' }
					: {})}
				onPress={() => {
					if (!openPasswordResetInNewTab) {
						accountStore.closeAccountModal();
					}
				}}
			>
				{t('account.manager.auth.forgotPassword')}
			</Link>
		) : null;
	const passwordDescriptionContent =
		passwordResetLink === null ? (
			passwordDescription
		) : (
			<div className="flex min-w-0 items-start justify-between gap-3">
				<span className="min-w-0">{passwordDescription}</span>
				{passwordResetLink}
			</div>
		);
	const passwordErrorMessageContent =
		passwordResetLink === null ? (
			passwordErrorMessage
		) : (
			<div className="flex min-w-0 items-start justify-between gap-3">
				<span className="min-w-0">{passwordErrorMessage}</span>
				{passwordResetLink}
			</div>
		);

	return (
		<div className="grid items-stretch gap-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
			<AccountPanel className="flex flex-col gap-3">
				<AccountAuthEntryMotion
					motionKey={
						shouldShowPasskeyPrimaryAuth ? 'passkey' : 'password'
					}
				>
					{shouldShowPasskeyPrimaryAuth ? (
						<div className="space-y-3">
							<div className="space-y-3">
								<div className="flex items-center gap-3 px-1">
									<span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-small bg-primary/10 text-primary-600">
										<FontAwesomeIcon
											icon={faFingerprint}
											className="w-4"
										/>
									</span>
									<div className="min-w-0">
										<p className="text-small font-medium leading-5 text-foreground-700">
											{t('account.manager.field.passkey')}
										</p>
										<p
											className={cn(
												'text-tiny leading-5',
												authCredentialErrorMessage ===
													null
													? 'text-foreground-500'
													: 'text-danger-600 dark:text-danger'
											)}
										>
											{authCredentialErrorMessage ??
												(isWebauthnSlow
													? getAccountClientErrorMessage(
															'webauthn-timeout',
															locale
														)
													: isWebauthnLoginPending ||
														  isWebauthnAccountRegistrationPending
														? t(
																ACCOUNT_MANAGER_STATUS_LABEL_KEYS.awaitingSystemVerification
															)
														: t(
																ACCOUNT_MANAGER_STATUS_LABEL_KEYS.passkeyPrompt
															))}
										</p>
									</div>
								</div>
								<Button
									fullWidth
									color="primary"
									isDisabled={
										isWebauthnAccountRegistrationPending
									}
									isLoading={isWebauthnLoginPending}
									startContent={
										isWebauthnLoginPending ? null : (
											<FontAwesomeIcon
												icon={faFingerprint}
												className="w-4"
											/>
										)
									}
									variant="flat"
									onPress={handleWebAuthnLogin}
								>
									{t('account.manager.auth.passkeyContinue')}
								</Button>
							</div>
							{authTermsConfirmation}
							<div className="space-y-3">
								<AccountCollapseMotion motionKey="passkey-registration-prompt">
									{canRegister &&
									isPasskeyRegistrationPromptVisible ? (
										<Button
											fullWidth
											color="primary"
											isDisabled={isWebauthnLoginPending}
											isLoading={
												isWebauthnAccountRegistrationPending
											}
											startContent={
												isWebauthnAccountRegistrationPending ? null : (
													<FontAwesomeIcon
														icon={faUserPlus}
														className="w-4"
													/>
												)
											}
											variant="flat"
											onPress={
												handleWebAuthnAccountRegistration
											}
										>
											{t(
												'account.manager.auth.passkeyRegister'
											)}
										</Button>
									) : null}
								</AccountCollapseMotion>
								<Button
									fullWidth
									size="sm"
									startContent={
										<FontAwesomeIcon
											icon={faKey}
											className="w-4"
										/>
									}
									className="h-9 text-foreground-600"
									variant="light"
									onPress={handlePasswordAuthEntryPress}
								>
									{t('account.manager.auth.passwordEntry')}
								</Button>
							</div>
						</div>
					) : (
						<div className="space-y-3">
							<div>
								<div className="flex gap-1 rounded-small bg-default-100 p-1 dark:bg-default-50/20">
									<Button
										fullWidth
										color={
											authMode === 'login'
												? 'primary'
												: 'default'
										}
										startContent={
											<FontAwesomeIcon
												icon={faRightToBracket}
												className="w-4"
											/>
										}
										variant={
											authMode === 'login'
												? 'flat'
												: 'light'
										}
										onPress={handleLoginModePress}
									>
										{t('account.manager.auth.loginTab')}
									</Button>
									{canRegister && (
										<Button
											fullWidth
											color={
												authMode === 'register'
													? 'primary'
													: 'default'
											}
											startContent={
												<FontAwesomeIcon
													icon={faUserPlus}
													className="w-4"
												/>
											}
											variant={
												authMode === 'register'
													? 'flat'
													: 'light'
											}
											onPress={handleRegisterModePress}
										>
											{t(
												'account.manager.auth.registerTab'
											)}
										</Button>
									)}
								</div>
								<form
									id={ACCOUNT_AUTH_PASSWORD_FORM_ID}
									className="mt-3"
									onSubmit={handleAuthSubmit}
								>
									<Input
										autoComplete={
											authMode === 'login'
												? 'username webauthn'
												: 'username'
										}
										description={
											authMode === 'register'
												? t('account.usernameRule', {
														max: USERNAME_MAX_LENGTH,
														min: USERNAME_MIN_LENGTH,
													})
												: undefined
										}
										isInvalid={
											authCredentialErrorMessage !== null
										}
										label={t(
											authMode === 'login'
												? 'account.manager.auth.loginIdentifierLabel'
												: 'account.manager.field.username'
										)}
										placeholder={t(
											authMode === 'login'
												? 'account.manager.auth.loginIdentifierPlaceholder'
												: 'account.manager.auth.usernamePlaceholder'
										)}
										startContent={
											<AccountInputIcon icon={faUser} />
										}
										value={username}
										validationBehavior="aria"
										onFocus={handleAuthCredentialInputFocus}
										onValueChange={handleAuthUsernameChange}
									/>
									<AccountCollapseMotion motionKey="registration-nickname">
										{authMode === 'register' ? (
											<div className="pt-3">
												<Input
													autoComplete="nickname"
													description={t(
														'account.nicknameRule',
														{
															max: NICKNAME_MAX_LENGTH,
														}
													)}
													errorMessage={
														isRegistrationNicknameInvalid
															? t(
																	'account.nicknameRule',
																	{
																		max: NICKNAME_MAX_LENGTH,
																	}
																)
															: (registrationNicknameErrorMessage ??
																undefined)
													}
													isInvalid={
														isRegistrationNicknameInvalid ||
														registrationNicknameErrorMessage !==
															null
													}
													label={t(
														'account.manager.field.nicknameOptional'
													)}
													placeholder={t(
														'account.manager.auth.nicknamePlaceholder'
													)}
													startContent={
														<AccountInputIcon
															icon={faUser}
														/>
													}
													value={registrationNickname}
													onValueChange={
														setRegistrationNickname
													}
												/>
											</div>
										) : null}
									</AccountCollapseMotion>
									<div className="mt-3">
										<Input
											autoComplete={
												authMode === 'login'
													? 'current-password webauthn'
													: 'new-password'
											}
											description={
												passwordDescriptionContent
											}
											errorMessage={
												passwordErrorMessageContent
											}
											isInvalid={
												isRegistrationPasswordInvalid ||
												authCredentialErrorMessage !==
													null
											}
											label={t(
												'account.manager.field.password'
											)}
											placeholder={
												authMode === 'login'
													? t(
															'account.manager.auth.passwordPlaceholderLogin'
														)
													: t(
															'account.manager.auth.passwordPlaceholderRegister'
														)
											}
											startContent={
												<AccountInputIcon
													icon={faKey}
												/>
											}
											type="password"
											value={password}
											validationBehavior="aria"
											onFocus={
												handleAuthCredentialInputFocus
											}
											onValueChange={
												handleAuthPasswordChange
											}
										/>
									</div>
								</form>
							</div>
							<div className="space-y-3">
								{isPasskeyPreferredAuthAvailable
									? null
									: authTermsConfirmation}
								<Button
									fullWidth
									color="primary"
									form={ACCOUNT_AUTH_PASSWORD_FORM_ID}
									isDisabled={
										username.trim().length === 0 ||
										password.length === 0 ||
										!hasAcceptedAuthTerms ||
										isRegistrationPasswordInvalid ||
										isRegistrationNicknameInvalid
									}
									isLoading={isSubmitting}
									startContent={
										isSubmitting ? null : (
											<FontAwesomeIcon
												icon={
													authMode === 'login'
														? faRightToBracket
														: faUserPlus
												}
												className="w-4"
											/>
										)
									}
									type="submit"
									variant="flat"
								>
									{authMode === 'login'
										? t('account.manager.auth.loginAction')
										: t(
												'account.manager.auth.registerAction'
											)}
								</Button>
								{isPasskeyPreferredAuthAvailable ? (
									<Button
										fullWidth
										size="sm"
										startContent={
											<FontAwesomeIcon
												icon={faFingerprint}
												className="w-4"
											/>
										}
										className="h-9 text-foreground-600"
										variant="light"
										onPress={handlePasskeyAuthEntryPress}
									>
										{t(
											'account.manager.auth.passkeyToggle'
										)}
									</Button>
								) : null}
							</div>
						</div>
					)}
				</AccountAuthEntryMotion>
			</AccountPanel>
			<AccountPanel className="space-y-3 text-small leading-6 text-foreground-600">
				<AccountPanelTitle
					icon={faShieldHalved}
					iconClassName="text-default-500"
				>
					{isSsoContext
						? t('account.manager.auth.sideTitleSso')
						: t('account.manager.auth.sideTitleSync')}
				</AccountPanelTitle>
				{isSsoContext ? (
					<>
						<p>{t('account.manager.auth.ssoDescription1')}</p>
						<p>{t('account.manager.auth.ssoDescription2')}</p>
					</>
				) : (
					<>
						<p>{t('account.manager.auth.syncDescription1')}</p>
						<p>{t('account.manager.auth.syncDescription2')}</p>
					</>
				)}
			</AccountPanel>
		</div>
	);
});
