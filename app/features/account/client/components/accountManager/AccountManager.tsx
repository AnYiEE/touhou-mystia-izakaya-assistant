'use client';

import {
	faArrowRightFromBracket,
	faDatabase,
	faPowerOff,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { memo, useCallback, useMemo, useState } from 'react';

import Button from '@/design/ui/components/button';
import Heading from '@/design/ui/components/heading';

import { ACCOUNT_SYNC_STATUS_MAP } from '@/domain/account/contracts';

import LegalStatement from '@/features/about/client/components/LegalStatement';
import AccountConfirmButton from '@/features/account/client/components/AccountConfirmButton';
import AccountSupportLink from '@/features/account/client/components/AccountSupportLink';
import AccountWorkspaceAdoptionPanel from '@/features/account/client/components/AccountWorkspaceAdoptionPanel';
import { ACCOUNT_MODAL_CLASS_NAMES } from '@/features/account/client/components/accountModalSpacing';
import { getAccountClientErrorMessage } from '@/features/account/client/errorMessage';
import { accountMessages } from '@/features/account/client/messages';
import {
	accountStore,
	checkAccountEmailVerificationRequired,
} from '@/features/account/client/state/accountStore';
import { type TAccountAuthPurpose } from '@/features/account/client/workspace/authContracts';
import { accountWorkspacePendingAuthStore } from '@/features/account/client/workspace/authRuntime';
import { workspaceStore } from '@/features/account/client/workspace/workspaceStore';
import { workspaceUiStore } from '@/features/account/client/workspace/workspaceUiStore';
import {
	PASSWORD_MAX_LENGTH,
	PASSWORD_MIN_LENGTH,
} from '@/features/account/constants';
import AccountEmailVerificationPanel from '@/features/account/emailVerification/client/AccountEmailVerificationPanel';
import { trackEvent } from '@/features/analytics/client/trackEvent';
import { useFeatureModuleAccess } from '@/features/featureAccess/client/useFeatureModuleAccess';
import { featureAccessMessages } from '@/features/featureAccess/messages';
import {
	CoordinatedModal,
	pushOverlayChild,
	requestOverlayClose,
} from '@/features/overlays/client';
import LocalDataManager from '@/features/preferences/client/dataManagement/LocalDataManager';
import { useVibrate } from '@/features/preferences/client/useVibrate';

import { useI18n } from '@/shared/i18n/useI18n';

import AccountAuthPanel from './AccountAuthPanel';
import AccountDangerZone from './AccountDangerZone';
import AccountOAuthGrantsPanel from './AccountOAuthGrantsPanel';
import AccountPasskeysPanel from './AccountPasskeysPanel';
import AccountProfilePanel, {
	AccountProfileSummary,
} from './AccountProfilePanel';
import AccountSessionsPanel from './AccountSessionsPanel';
import { AccountPanel, AccountPanelTitle } from './accountPanelLayout';
import { type IAccountActionController } from './controller';
import {
	ACCOUNT_MANAGER_STATUS_LABEL_KEYS,
	ACCOUNT_MANAGER_SUCCESS_MESSAGE_KEY_SET,
	getAccountBootstrapErrorMessage,
	getAccountLoginSupportMessage,
} from './copy';
import { useAccountAuthentication } from './useAccountAuthentication';
import { useAccountDestructiveActions } from './useAccountDestructiveActions';
import { useAccountOAuthGrants } from './useAccountOAuthGrants';
import { useAccountPasskeys } from './useAccountPasskeys';
import { useAccountProfile } from './useAccountProfile';
import { useAccountSessions } from './useAccountSessions';

const ACCOUNT_DATA_MANAGER_COORDINATION = {
	id: 'account.data-manager',
} as const;
const ACCOUNT_HEADING_CLASS_NAMES = { subTitle: '!-mt-3' } as const;
const ACCOUNT_LEGAL_COORDINATION = { id: 'account.legal' } as const;

interface IProps {
	authPurpose?: TAccountAuthPurpose;
	passwordResetEnabled: boolean;
}

export default memo<IProps>(function AccountManager({
	authPurpose = 'default',
	passwordResetEnabled,
}) {
	const { locale, t } = useI18n(accountMessages);
	const { t: tFeatureAccess } = useI18n(featureAccessMessages);
	const vibrate = useVibrate();

	const bootstrapStatus = accountStore.shared.bootstrapStatus.use();
	const csrfToken = accountStore.shared.csrfToken.use();
	const emailVerificationGateOpen =
		accountStore.shared.emailVerificationGateOpen.use();
	const emailVerificationEnabled =
		accountStore.shared.emailVerificationEnabled.use();
	const hasPassword = accountStore.shared.hasPassword.use();
	const lastError = accountStore.shared.sync.lastError.use();
	const passwordMustChange = accountStore.shared.passwordMustChange.use();
	const pendingAuth = accountWorkspacePendingAuthStore.value.use();
	const sessionInitialData = accountStore.shared.sessionInitialData.use();
	const oauthGrantInitialData =
		accountStore.shared.oauthGrantInitialData.use();
	const user = accountStore.shared.user.use();
	const webauthnInitialData = accountStore.shared.webauthnInitialData.use();
	const workspacePhase = workspaceStore.phase.use();
	const workspaceError = workspaceStore.error.use();
	const isAccountModalOpen = accountStore.shared.accountModal.isOpen.use();
	const accountSyncAccess = useFeatureModuleAccess('account.sync');

	const [message, setMessage] = useState<string | null>(null);

	const [isDataManagerModalOpen, setIsDataManagerModalOpen] = useState(false);

	const [isLegalModalOpen, setIsLegalModalOpen] = useState(false);
	const [isLogoutConfirmOpen, setIsLogoutConfirmOpen] = useState(false);
	const [isLogoutAllConfirmOpen, setIsLogoutAllConfirmOpen] = useState(false);

	const [isSubmitting, setIsSubmitting] = useState(false);

	const handleOpenLegalModal = useCallback(() => {
		trackEvent(trackEvent.category.click, 'account.legal.open');
		if (authPurpose === 'required-account') {
			workspaceUiStore.isLegalRequiredOpen.set(true);
			return;
		}
		pushOverlayChild({
			childId: 'account.legal',
			onOpenChild: () => {
				setIsLegalModalOpen(true);
			},
			parentId: 'account.main',
		});
	}, [authPurpose]);

	const handleCloseLegalModal = useCallback(() => {
		vibrate();
		setIsLegalModalOpen(false);
		requestOverlayClose('account.legal');
	}, [vibrate]);

	const handleOpenDataManagerModal = useCallback(() => {
		vibrate();
		trackEvent(trackEvent.category.click, 'account.dataManager.open');
		pushOverlayChild({
			childId: 'account.data-manager',
			onOpenChild: () => {
				setIsDataManagerModalOpen(true);
			},
			parentId: 'account.main',
		});
	}, [vibrate]);

	const handleCloseDataManagerModal = useCallback(() => {
		vibrate();
		setIsDataManagerModalOpen(false);
		requestOverlayClose('account.data-manager');
	}, [vibrate]);

	const actionController = {
		isSubmitting,
		message,
		setIsSubmitting,
		setMessage,
	} satisfies IAccountActionController;
	const accountAccessBlocked =
		passwordMustChange ||
		checkAccountEmailVerificationRequired(
			user,
			emailVerificationEnabled,
			emailVerificationGateOpen
		);
	const passkeyController = useAccountPasskeys({
		accountAccessBlocked,
		controller: actionController,
		csrfToken,
		user,
		vibrate,
		webauthnInitialData,
	});
	const authentication = useAccountAuthentication({
		authPurpose,
		bootstrapStatus,
		controller: actionController,
		isAccountModalOpen,
		passkeyCapabilities: passkeyController,
		user,
		vibrate,
	});
	const profileController = useAccountProfile({
		controller: actionController,
		csrfToken,
		hasPassword,
		passwordMustChange,
		signalCurrentWebAuthnUserDetails:
			passkeyController.signalCurrentWebAuthnUserDetails,
		user,
		vibrate,
	});
	const sessionsController = useAccountSessions({
		accountAccessBlocked,
		bootstrapStatus,
		controller: actionController,
		csrfToken,
		sessionInitialData,
		user,
		vibrate,
	});
	const oauthGrantsController = useAccountOAuthGrants({
		accountAccessBlocked,
		bootstrapStatus,
		controller: actionController,
		csrfToken,
		oauthGrantInitialData,
		sessionListUpdatedAtRef: sessionsController.sessionListUpdatedAtRef,
		setAccountSessions: sessionsController.setAccountSessions,
		setAccountSessionsUserId: sessionsController.setAccountSessionsUserId,
		user,
		vibrate,
	});
	const destructiveActions = useAccountDestructiveActions({
		controller: actionController,
		csrfToken,
		isAccountSyncAllowed: accountSyncAccess.allowed,
		user,
		vibrate,
	});
	const {
		accountManagerRootRef,
		authMode,
		isOAuthContext,
		shouldHideAfterOAuthAuth,
	} = authentication;
	const { passwordChangeError, profileError } = profileController;
	const { passkeys, passkeysUserId } = passkeyController;
	const { accountSessions, accountSessionsUserId } = sessionsController;
	const { oauthGrants, oauthGrantsUserId } = oauthGrantsController;
	const { handleLogout, handleLogoutAll } = destructiveActions;
	const isGuestAdoptionPending =
		workspacePhase === 'transitioning' &&
		pendingAuth?.reason === 'guest-adoption';
	const isGuestAdoptionRecovery =
		isGuestAdoptionPending && workspaceError !== null;

	const visibleOAuthGrants = useMemo(
		() => (user?.id === oauthGrantsUserId ? oauthGrants : []),
		[oauthGrants, oauthGrantsUserId, user?.id]
	);
	const visibleAccountSessions = useMemo(
		() => (user?.id === accountSessionsUserId ? accountSessions : []),
		[accountSessions, accountSessionsUserId, user?.id]
	);
	const visiblePasskeys = useMemo(
		() => (user?.id === passkeysUserId ? passkeys : []),
		[passkeys, passkeysUserId, user?.id]
	);

	if (isGuestAdoptionRecovery) {
		return <AccountWorkspaceAdoptionPanel />;
	}
	if (workspacePhase === 'transitioning' && !isGuestAdoptionPending) {
		return null;
	}

	if (bootstrapStatus === 'error') {
		return (
			<div className="space-y-4">
				<Heading as="h2" isFirst>
					{t('account.manager.ui.title')}
				</Heading>
				<p className="text-small leading-5 text-danger-600 dark:text-danger">
					{getAccountBootstrapErrorMessage(lastError, t)}
					{lastError === null ||
					lastError === 'server-misconfigured' ? (
						<>
							{t('account.manager.bootstrapSupportPrefix')}
							<AccountSupportLink
								className="text-small leading-5"
								eventContext="login"
							/>
						</>
					) : null}
				</p>
			</div>
		);
	}

	if (bootstrapStatus !== 'anonymous' && bootstrapStatus !== 'loggedIn') {
		return null;
	}

	if (shouldHideAfterOAuthAuth) {
		return null;
	}

	const isMessageSuccess =
		message !== null &&
		ACCOUNT_MANAGER_SUCCESS_MESSAGE_KEY_SET.has(message);
	const messageText =
		message === null ? null : getAccountClientErrorMessage(message, locale);
	const authErrorMessage =
		user === null && messageText !== null && !isMessageSuccess
			? messageText
			: null;
	const registrationNicknameErrorMessage =
		authMode === 'register' && message === 'invalid-nickname'
			? authErrorMessage
			: null;
	const authCredentialErrorMessage =
		registrationNicknameErrorMessage === null ? authErrorMessage : null;
	const isPasswordResetVisible =
		passwordResetEnabled &&
		authMode === 'login' &&
		message !== 'user-deleted' &&
		message !== 'user-disabled';
	const openPasswordResetInNewTab =
		isOAuthContext || authPurpose !== 'default';
	const accountLoginSupportMessage =
		authMode === 'login'
			? getAccountLoginSupportMessage(message, t, {
					showInvalidCredentialsSupport: !passwordResetEnabled,
				})
			: null;
	const accountStatusMessage =
		messageText !== null && authErrorMessage === null ? messageText : null;
	const isAccountSyncPaused =
		user?.sync_status === ACCOUNT_SYNC_STATUS_MAP.pausedEmpty;
	const isAccountSyncRestricted =
		user !== null &&
		!accountSyncAccess.isLoading &&
		!accountSyncAccess.allowed;
	const accountSyncRestrictionDescription =
		accountSyncAccess.reason === 'denied' ||
		accountSyncAccess.reason === 'grant-required'
			? tFeatureAccess('featureAccess.title.accountSyncUnavailable')
			: accountSyncAccess.reason === 'unavailable'
				? tFeatureAccess('featureAccess.title.unavailable')
				: tFeatureAccess('featureAccess.title.loginRequired');
	const isAccountSyncWarning = isAccountSyncPaused || isAccountSyncRestricted;
	const accountStatusDescription = isAccountSyncRestricted
		? accountSyncRestrictionDescription
		: isAccountSyncPaused
			? t(ACCOUNT_MANAGER_STATUS_LABEL_KEYS.paused)
			: (accountStatusMessage ??
				t(ACCOUNT_MANAGER_STATUS_LABEL_KEYS.connected));
	const passwordDescription =
		authCredentialErrorMessage === null
			? authMode === 'register'
				? t('account.passwordRule', {
						max: PASSWORD_MAX_LENGTH,
						min: PASSWORD_MIN_LENGTH,
					})
				: t('account.manager.ui.passwordSignInDescription')
			: undefined;
	const passwordChangeErrorMessage =
		passwordChangeError === null
			? null
			: getAccountClientErrorMessage(passwordChangeError, locale);
	const profileErrorMessage =
		profileError === null
			? null
			: getAccountClientErrorMessage(profileError, locale);
	const profileNicknameErrorMessage =
		profileError === 'invalid-nickname' ? profileErrorMessage : null;
	const profileUsernameErrorMessage =
		profileError !== null &&
		profileError !== 'invalid-nickname' &&
		profileError !== 'invalid-password'
			? profileErrorMessage
			: null;
	const profileCurrentPasswordErrorMessage =
		profileError === 'invalid-password' ? profileErrorMessage : null;
	const isOAuthGrantsReady = user !== null && oauthGrantsUserId === user.id;
	const isAccountSessionsReady =
		user !== null && accountSessionsUserId === user.id;
	const isPasskeyListReady = user !== null && passkeysUserId === user.id;

	return (
		<section
			ref={accountManagerRootRef}
			aria-label={
				user === null
					? t('account.manager.ui.ariaSignIn')
					: t('account.manager.ui.ariaManage')
			}
			tabIndex={-1}
			className="min-w-0 max-w-full space-y-4 rounded-small px-1.5 outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-background"
		>
			<Heading
				as="h2"
				isFirst
				subTitle={
					user === null
						? isOAuthContext
							? t('account.manager.ui.descriptionOAuthSignIn')
							: t('account.manager.ui.descriptionSyncSignIn')
						: t('account.manager.ui.descriptionManage')
				}
				classNames={ACCOUNT_HEADING_CLASS_NAMES}
			>
				{isOAuthContext && user === null
					? t('account.manager.ui.oauthSignInAction')
					: t('account.manager.ui.title')}
			</Heading>
			{user === null ? (
				<AccountAuthPanel
					{...authentication}
					accountLoginSupportMessage={accountLoginSupportMessage}
					authCredentialErrorMessage={authCredentialErrorMessage}
					handleOpenLegalModal={handleOpenLegalModal}
					isPasswordResetVisible={isPasswordResetVisible}
					isSubmitting={isSubmitting}
					openPasswordResetInNewTab={openPasswordResetInNewTab}
					passwordDescription={passwordDescription}
					registrationNicknameErrorMessage={
						registrationNicknameErrorMessage
					}
				/>
			) : (
				<div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
					<div className="min-w-0 space-y-4">
						<AccountProfileSummary
							accountStatusDescription={accountStatusDescription}
							accountStatusMessage={accountStatusMessage}
							isAccountSyncWarning={isAccountSyncWarning}
							isMessageSuccess={isMessageSuccess}
							passwordMustChange={passwordMustChange}
							user={user}
						/>
						{!passwordMustChange && emailVerificationEnabled && (
							<AccountEmailVerificationPanel
								csrfToken={csrfToken}
								hasPassword={hasPassword}
								user={user}
							/>
						)}
						{!passwordMustChange && (
							<AccountPasskeysPanel
								{...passkeyController}
								isPasskeyListReady={isPasskeyListReady}
								isSubmitting={isSubmitting}
								visiblePasskeys={visiblePasskeys}
							/>
						)}
						<AccountProfilePanel
							{...profileController}
							csrfToken={csrfToken}
							isSubmitting={isSubmitting}
							passwordChangeErrorMessage={
								passwordChangeErrorMessage
							}
							passwordMustChange={passwordMustChange}
							profileCurrentPasswordErrorMessage={
								profileCurrentPasswordErrorMessage
							}
							profileNicknameErrorMessage={
								profileNicknameErrorMessage
							}
							profileUsernameErrorMessage={
								profileUsernameErrorMessage
							}
						/>
					</div>
					{!passwordMustChange && (
						<AccountPanel className="space-y-4">
							<div>
								<AccountPanelTitle icon={faDatabase}>
									{t('account.manager.ui.dataAndSessions')}
								</AccountPanelTitle>
								<div className="flex flex-col gap-2">
									<Button
										fullWidth
										className="justify-start"
										isDisabled={isSubmitting}
										startContent={
											<FontAwesomeIcon
												icon={faDatabase}
												className="w-4"
											/>
										}
										variant="flat"
										onClick={handleOpenDataManagerModal}
									>
										{t('account.manager.ui.dataManagement')}
									</Button>
									<AccountConfirmButton
										buttonLabel={t(
											'account.manager.ui.logout'
										)}
										color="danger"
										confirmLabel={t(
											'account.workspace.session.confirmExit'
										)}
										icon={faArrowRightFromBracket}
										isDisabled={
											isSubmitting || csrfToken === null
										}
										isCancelDisabled={isSubmitting}
										isLoading={isSubmitting}
										isOpen={isLogoutConfirmOpen}
										onCancel={() => {
											if (!isSubmitting) {
												setIsLogoutConfirmOpen(false);
											}
										}}
										onConfirm={() => {
											setIsLogoutConfirmOpen(false);
											handleLogout();
										}}
										onOpenChange={setIsLogoutConfirmOpen}
									/>
									<p className="text-tiny leading-5 text-foreground-500">
										{t('account.workspace.logoutHint')}
									</p>
									<AccountConfirmButton
										buttonLabel={t(
											'account.manager.ui.logoutAll'
										)}
										color="danger"
										confirmLabel={t(
											'account.workspace.logoutAllConfirm'
										)}
										icon={faPowerOff}
										isDisabled={
											isSubmitting || csrfToken === null
										}
										isCancelDisabled={isSubmitting}
										isLoading={isSubmitting}
										isOpen={isLogoutAllConfirmOpen}
										onCancel={() => {
											if (!isSubmitting) {
												setIsLogoutAllConfirmOpen(
													false
												);
											}
										}}
										onConfirm={() => {
											setIsLogoutAllConfirmOpen(false);
											handleLogoutAll();
										}}
										onOpenChange={setIsLogoutAllConfirmOpen}
									/>
									<p className="text-tiny leading-5 text-foreground-500">
										{t('account.workspace.logoutAllHint')}
									</p>
								</div>
								<AccountSessionsPanel
									{...sessionsController}
									isAccountSessionsReady={
										isAccountSessionsReady
									}
									isSubmitting={isSubmitting}
									visibleAccountSessions={
										visibleAccountSessions
									}
								/>
								<AccountOAuthGrantsPanel
									{...oauthGrantsController}
									csrfToken={csrfToken}
									isOAuthGrantsReady={isOAuthGrantsReady}
									isSubmitting={isSubmitting}
									visibleOAuthGrants={visibleOAuthGrants}
								/>
							</div>
							<AccountDangerZone
								{...destructiveActions}
								csrfToken={csrfToken}
								isAccountSyncAllowed={accountSyncAccess.allowed}
								isSubmitting={isSubmitting}
								user={user}
							/>
						</AccountPanel>
					)}
				</div>
			)}
			<CoordinatedModal
				classNames={ACCOUNT_MODAL_CLASS_NAMES}
				coordination={ACCOUNT_DATA_MANAGER_COORDINATION}
				isOpen={isDataManagerModalOpen}
				size="2xl"
				onClose={handleCloseDataManagerModal}
			>
				<div className="space-y-4 px-1.5">
					<Heading as="h2" isFirst>
						{t('account.manager.ui.dataManagement')}
					</Heading>
					<LocalDataManager isFullWidth />
				</div>
			</CoordinatedModal>
			<CoordinatedModal
				classNames={ACCOUNT_MODAL_CLASS_NAMES}
				coordination={ACCOUNT_LEGAL_COORDINATION}
				isOpen={isLegalModalOpen}
				size="2xl"
				onClose={handleCloseLegalModal}
			>
				<div className="px-1.5">
					<LegalStatement />
				</div>
			</CoordinatedModal>
		</section>
	);
});
