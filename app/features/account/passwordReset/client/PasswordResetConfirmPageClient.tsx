'use client';

import {
	faCircleCheck,
	faKey,
	faTriangleExclamation,
} from '@fortawesome/free-solid-svg-icons';
import { useRouter } from 'next/navigation';
import {
	type SyntheticEvent,
	memo,
	useCallback,
	useRef,
	useState,
} from 'react';

import Button from '@/design/ui/components/button';
import Input from '@/design/ui/components/input';
import Link from '@/design/ui/components/link';

import { confirmAccountPasswordReset } from '@/features/account/client/api';
import AccountSupportLink from '@/features/account/client/components/AccountSupportLink';
import { accountMessages } from '@/features/account/client/messages';
import { accountStore } from '@/features/account/client/state/accountStore';
import { useRemoveUrlSearchParam } from '@/features/account/client/useRemoveUrlSearchParam';
import {
	PASSWORD_MAX_LENGTH,
	PASSWORD_MIN_LENGTH,
	checkPasswordPolicy,
} from '@/features/account/constants';
import {
	OAuthAuthorizeDetailList,
	OAuthAuthorizeDetailRow,
	OAuthAuthorizeNotice,
	OAuthAuthorizePanel,
	authorizePanelIcons,
} from '@/features/account/oauth/authorize/client';
import PasswordResetSupport from '@/features/account/passwordReset/client/PasswordResetSupport';
import PasswordResetUnavailablePageContent from '@/features/account/passwordReset/client/PasswordResetUnavailablePageContent';
import {
	type TPasswordResetMessageKey,
	passwordResetMessages,
} from '@/features/account/passwordReset/client/messages';
import { type TPasswordResetLinkState } from '@/features/account/passwordReset/contracts';
import { trackEvent } from '@/features/analytics/client/trackEvent';

import { useI18n } from '@/shared/i18n/useI18n';

type TViewState = TPasswordResetLinkState | { kind: 'success' };

function getErrorCopy(
	state: Exclude<TViewState, { kind: 'confirm' } | { kind: 'success' }>,
	t: (key: TPasswordResetMessageKey) => string
) {
	switch (state.kind) {
		case 'account-disabled':
			return {
				body: (
					<>
						{t('passwordReset.status.accountDisabledBodyPrefix')}
						<AccountSupportLink
							className="text-small leading-5"
							eventContext="password-reset"
						/>
					</>
				),
				title: t('passwordReset.status.accountDisabledTitle'),
			};
		case 'expired':
			return {
				body: t('passwordReset.status.expiredBody'),
				title: t('passwordReset.status.expiredTitle'),
			};
		case 'password-not-set':
			return {
				body: (
					<>
						{t('passwordReset.status.passwordNotSetBodyPrefix')}
						<AccountSupportLink
							className="text-small leading-5"
							eventContext="password-reset"
						/>
					</>
				),
				title: t('passwordReset.status.passwordNotSetTitle'),
			};
		case 'temporary':
			return {
				body: t('passwordReset.status.temporaryBody'),
				title: t('passwordReset.status.temporaryTitle'),
			};
		case 'invalid':
			return {
				body: t('passwordReset.status.invalidBody'),
				title: t('passwordReset.status.invalidTitle'),
			};
	}
}

export default memo(function PasswordResetConfirmPageClient({
	initialState,
	isAvailable,
	token,
}: {
	initialState: TPasswordResetLinkState;
	isAvailable: boolean;
	token: string;
}) {
	const router = useRouter();
	const { t } = useI18n(passwordResetMessages);
	const { t: tAccount } = useI18n(accountMessages);
	const [newPassword, setNewPassword] = useState('');
	const [confirmPassword, setConfirmPassword] = useState('');
	const [newPasswordError, setNewPasswordError] = useState<string | null>(
		null
	);
	const [passwordError, setPasswordError] = useState<string | null>(null);
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [viewState, setViewState] = useState<TViewState>(initialState);
	const isSubmittingRef = useRef(false);

	useRemoveUrlSearchParam('token');

	const handleSubmit = useCallback(
		(event: SyntheticEvent<HTMLFormElement>) => {
			event.preventDefault();
			if (
				isSubmittingRef.current ||
				newPassword === '' ||
				!checkPasswordPolicy(newPassword) ||
				newPassword !== confirmPassword
			) {
				return;
			}
			trackEvent(
				trackEvent.category.click,
				'account.passwordReset.update'
			);
			isSubmittingRef.current = true;
			setIsSubmitting(true);
			setNewPasswordError(null);
			setPasswordError(null);
			void confirmAccountPasswordReset({
				new_password: newPassword,
				token,
			})
				.then((result) => {
					if (result.status === 'ok') {
						trackEvent.withoutInteractionCount(
							trackEvent.category.result,
							'account.passwordReset.updateSucceeded'
						);
						setViewState({ kind: 'success' });
						return;
					}
					trackEvent.withoutInteractionCount(
						trackEvent.category.error,
						'account.passwordReset.updateFailed',
						result.message
					);
					switch (result.message) {
						case 'password-reset-account-disabled':
							setViewState({ kind: 'account-disabled' });
							return;
						case 'password-reset-invalid-token':
							setViewState({ kind: 'invalid' });
							return;
						case 'password-reset-token-expired':
							setViewState({ kind: 'expired' });
							return;
						case 'password-not-set':
							setViewState({ kind: 'password-not-set' });
							return;
						case 'invalid-password-rule':
							setNewPasswordError(
								tAccount('account.passwordRule', {
									max: PASSWORD_MAX_LENGTH,
									min: PASSWORD_MIN_LENGTH,
								})
							);
							return;
						case 'password-reset-same-password':
							setNewPasswordError(
								t('passwordReset.confirm.samePassword')
							);
							return;
						default:
							setPasswordError(
								t('passwordReset.confirm.unknownError')
							);
					}
				})
				.catch(() => {
					trackEvent.withoutInteractionCount(
						trackEvent.category.error,
						'account.passwordReset.updateFailed',
						'exception'
					);
					setPasswordError(t('passwordReset.confirm.unknownError'));
				})
				.finally(() => {
					isSubmittingRef.current = false;
					setIsSubmitting(false);
				});
		},
		[confirmPassword, newPassword, t, tAccount, token]
	);

	const handleReturnToLogin = useCallback(() => {
		trackEvent(
			trackEvent.category.click,
			'account.passwordReset.returnLogin'
		);
		accountStore.openAccountModal();
		router.push('/');
	}, [router]);

	if (!isAvailable) {
		return <PasswordResetUnavailablePageContent />;
	}

	if (viewState.kind === 'success') {
		return (
			<div className="min-h-main-content text-foreground">
				<OAuthAuthorizePanel
					icon={faCircleCheck}
					subtitle={t('passwordReset.success.body')}
					title={t('passwordReset.success.title')}
				>
					<div className="flex border-t border-default-200/80 pt-4 sm:justify-end">
						<Button
							className="sm:min-w-32"
							color="primary"
							type="button"
							variant="flat"
							onPress={handleReturnToLogin}
						>
							{t('passwordReset.success.return')}
						</Button>
					</div>
				</OAuthAuthorizePanel>
			</div>
		);
	}

	if (viewState.kind !== 'confirm') {
		const copy = getErrorCopy(viewState, t);
		const hasInlineSupport =
			viewState.kind === 'account-disabled' ||
			viewState.kind === 'password-not-set';
		const canRequestAgain =
			viewState.kind === 'invalid' || viewState.kind === 'expired';
		return (
			<div className="min-h-main-content text-foreground">
				<OAuthAuthorizePanel
					icon={faTriangleExclamation}
					subtitle={t('passwordReset.status.subtitle')}
					tone="warning"
					title={copy.title}
				>
					<OAuthAuthorizeNotice
						icon={authorizePanelIcons.error}
						tone="warning"
					>
						{copy.body}
					</OAuthAuthorizeNotice>
					{hasInlineSupport ? null : <PasswordResetSupport />}
					<div className="flex flex-col-reverse gap-2 border-t border-default-200/80 pt-4 sm:flex-row sm:justify-end">
						{viewState.kind === 'temporary' ? (
							<Button
								color="primary"
								type="button"
								variant="flat"
								onPress={() => {
									trackEvent(
										trackEvent.category.click,
										'account.passwordReset.retry'
									);
									globalThis.location.reload();
								}}
							>
								{t('passwordReset.status.retry')}
							</Button>
						) : canRequestAgain ? (
							<Button
								animationUnderline={false}
								as={Link}
								color="primary"
								href="/account/password-reset"
								role="link"
								variant="flat"
								onPress={() => {
									trackEvent(
										trackEvent.category.click,
										'account.passwordReset.requestAgain'
									);
								}}
							>
								{t('passwordReset.status.requestAgain')}
							</Button>
						) : null}
					</div>
				</OAuthAuthorizePanel>
			</div>
		);
	}

	const passwordDescription = tAccount('account.passwordRule', {
		max: PASSWORD_MAX_LENGTH,
		min: PASSWORD_MIN_LENGTH,
	});
	const isNewPasswordInvalid =
		newPassword.length > 0 && !checkPasswordPolicy(newPassword);
	const passwordsMismatch =
		confirmPassword !== '' && newPassword !== confirmPassword;

	return (
		<div className="min-h-main-content text-foreground">
			<OAuthAuthorizePanel
				icon={faKey}
				subtitle={t('passwordReset.confirm.subtitle')}
				title={t('passwordReset.confirm.title')}
			>
				<OAuthAuthorizeDetailList>
					<OAuthAuthorizeDetailRow
						label={tAccount('account.manager.field.username')}
						value={viewState.username}
					/>
					<OAuthAuthorizeDetailRow
						label={t('passwordReset.confirm.email')}
						value={viewState.email}
					/>
				</OAuthAuthorizeDetailList>
				<form className="space-y-3" onSubmit={handleSubmit}>
					<Input
						autoComplete="new-password"
						description={passwordDescription}
						errorMessage={
							isNewPasswordInvalid
								? passwordDescription
								: (newPasswordError ?? undefined)
						}
						isInvalid={
							isNewPasswordInvalid || newPasswordError !== null
						}
						label={t('passwordReset.confirm.newPassword')}
						type="password"
						value={newPassword}
						onValueChange={(value) => {
							setNewPassword(value);
							setNewPasswordError(null);
							setPasswordError(null);
						}}
					/>
					<Input
						autoComplete="new-password"
						errorMessage={
							passwordsMismatch
								? t('passwordReset.confirm.passwordMismatch')
								: (passwordError ?? undefined)
						}
						isInvalid={passwordsMismatch || passwordError !== null}
						label={t('passwordReset.confirm.confirmPassword')}
						type="password"
						value={confirmPassword}
						onValueChange={(value) => {
							setConfirmPassword(value);
							setPasswordError(null);
						}}
					/>
					<Button
						fullWidth
						color="primary"
						isDisabled={
							newPassword === '' ||
							confirmPassword === '' ||
							isNewPasswordInvalid ||
							passwordsMismatch ||
							newPasswordError !== null
						}
						isLoading={isSubmitting}
						type="submit"
						variant="flat"
					>
						{t('passwordReset.confirm.action')}
					</Button>
				</form>
			</OAuthAuthorizePanel>
		</div>
	);
});
