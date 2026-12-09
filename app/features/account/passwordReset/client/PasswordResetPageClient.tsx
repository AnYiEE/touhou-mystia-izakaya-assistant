'use client';

import {
	faCircleCheck,
	faEnvelope,
	faPaperPlane,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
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

import { requestAccountPasswordReset } from '@/features/account/client/api';
import { OAuthAuthorizePanel } from '@/features/account/oauth/authorize/client';
import PasswordResetSupport from '@/features/account/passwordReset/client/PasswordResetSupport';
import PasswordResetUnavailablePageContent from '@/features/account/passwordReset/client/PasswordResetUnavailablePageContent';
import { passwordResetMessages } from '@/features/account/passwordReset/client/messages';
import { trackEvent } from '@/features/analytics/client/trackEvent';

import { useI18n } from '@/shared/i18n/useI18n';

export default memo(function PasswordResetPageClient({
	isAvailable,
}: {
	isAvailable: boolean;
}) {
	const { t } = useI18n(passwordResetMessages);
	const [identifier, setIdentifier] = useState('');
	const [errorMessage, setErrorMessage] = useState<string | null>(null);
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [isSent, setIsSent] = useState(false);
	const isSubmittingRef = useRef(false);

	const handleSubmit = useCallback(
		(event: SyntheticEvent<HTMLFormElement>) => {
			event.preventDefault();
			const trimmedIdentifier = identifier.trim();
			if (trimmedIdentifier === '' || isSubmittingRef.current) {
				return;
			}
			trackEvent(
				trackEvent.category.click,
				'account.passwordReset.request'
			);
			isSubmittingRef.current = true;
			setIsSubmitting(true);
			setErrorMessage(null);
			void requestAccountPasswordReset({ identifier: trimmedIdentifier })
				.then((result) => {
					if (result.status === 'error') {
						trackEvent.withoutInteractionCount(
							trackEvent.category.error,
							'account.passwordReset.requestFailed',
							result.message
						);
						setErrorMessage(
							t('passwordReset.request.unknownError')
						);
						return;
					}
					trackEvent.withoutInteractionCount(
						trackEvent.category.result,
						'account.passwordReset.requestSucceeded'
					);
					setIsSent(true);
				})
				.catch(() => {
					trackEvent.withoutInteractionCount(
						trackEvent.category.error,
						'account.passwordReset.requestFailed',
						'unknown'
					);
					setErrorMessage(t('passwordReset.request.unknownError'));
				})
				.finally(() => {
					isSubmittingRef.current = false;
					setIsSubmitting(false);
				});
		},
		[identifier, t]
	);

	if (!isAvailable) {
		return <PasswordResetUnavailablePageContent />;
	}

	return (
		<div className="min-h-main-content text-foreground">
			<OAuthAuthorizePanel
				icon={isSent ? faCircleCheck : faEnvelope}
				subtitle={
					isSent ? undefined : t('passwordReset.request.subtitle')
				}
				title={
					isSent
						? t('passwordReset.request.sentTitle')
						: t('passwordReset.request.title')
				}
			>
				{isSent ? (
					<p className="text-small leading-6 text-foreground-600">
						{t('passwordReset.request.sentBody')}
					</p>
				) : (
					<form className="space-y-4" onSubmit={handleSubmit}>
						<Input
							autoComplete="username"
							errorMessage={errorMessage ?? undefined}
							isInvalid={errorMessage !== null}
							label={t('passwordReset.request.identifierLabel')}
							placeholder={t(
								'passwordReset.request.identifierPlaceholder'
							)}
							startContent={
								<FontAwesomeIcon
									icon={faEnvelope}
									className="w-3.5 text-default-400"
								/>
							}
							value={identifier}
							onValueChange={(value) => {
								setIdentifier(value);
								setErrorMessage(null);
							}}
						/>
						<Button
							fullWidth
							color="primary"
							isDisabled={identifier.trim() === ''}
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
							{t('passwordReset.request.action')}
						</Button>
					</form>
				)}

				<PasswordResetSupport />

				<div className="flex border-t border-default-200/80 pt-4 sm:justify-end">
					<Button
						animationUnderline={false}
						as={Link}
						className="sm:w-auto sm:min-w-32"
						color="primary"
						fullWidth
						href="/"
						role="link"
						variant="flat"
						onPress={() => {
							trackEvent(
								trackEvent.category.click,
								'account.passwordReset.returnHome',
								'request'
							);
						}}
					>
						{t('passwordReset.unavailable.back')}
					</Button>
				</div>
			</OAuthAuthorizePanel>
		</div>
	);
});
