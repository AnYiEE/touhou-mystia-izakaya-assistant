'use client';

import {
	faCircleCheck,
	faEnvelope,
	faTriangleExclamation,
} from '@fortawesome/free-solid-svg-icons';
import { useRouter } from 'next/navigation';
import { memo, useCallback, useRef, useState } from 'react';

import Button from '@/design/ui/components/button';

import { publishAccountRuntimeInvalidation } from '@/features/account/client/accountRuntimeInvalidation';
import { confirmEmailVerification } from '@/features/account/client/api';
import AccountSupportLink from '@/features/account/client/components/AccountSupportLink';
import { accountMessages } from '@/features/account/client/messages';
import { refreshAccountStateFromInvalidation } from '@/features/account/client/session';
import { accountStore } from '@/features/account/client/state/accountStore';
import { useRemoveUrlSearchParam } from '@/features/account/client/useRemoveUrlSearchParam';
import type { TEmailVerificationLinkState } from '@/features/account/contracts';
import { emailVerificationMessages } from '@/features/account/emailVerification/client/messages';
import {
	OAuthAuthorizeDetailList,
	OAuthAuthorizeDetailRow,
	OAuthAuthorizeNotice,
	OAuthAuthorizePanel,
	authorizePanelIcons,
} from '@/features/account/oauth/authorize/client';
import { trackEvent } from '@/features/analytics/client/trackEvent';

import { useI18n } from '@/shared/i18n/useI18n';
import { siteMessages } from '@/shared/site/messages';

interface IProps {
	initialState: TEmailVerificationLinkState;
	token: string;
}

type TViewState =
	| TEmailVerificationLinkState
	| { kind: 'submitting' }
	| { kind: 'success'; stateEpoch: number; userId: string; username: string };

export default memo<IProps>(function EmailVerificationPageClient({
	initialState,
	token,
}) {
	const router = useRouter();
	const { t } = useI18n(emailVerificationMessages);
	const { t: tAccount } = useI18n(accountMessages);
	const { t: tSite } = useI18n(siteMessages);
	const shortName = tSite('site.shortName');
	const [viewState, setViewState] = useState<TViewState>(initialState);
	const [isContinuing, setIsContinuing] = useState(false);
	const isSubmittingRef = useRef(false);

	useRemoveUrlSearchParam('token');

	const handleConfirm = useCallback(() => {
		if (isSubmittingRef.current) {
			return;
		}
		trackEvent(
			trackEvent.category.click,
			'account.emailVerification.confirm',
			'standalone-page'
		);
		isSubmittingRef.current = true;
		setViewState({ kind: 'submitting' });
		void confirmEmailVerification(token)
			.then((result) => {
				if (result.status === 'ok') {
					trackEvent.withoutInteractionCount(
						trackEvent.category.result,
						'account.emailVerification.confirmSucceeded',
						'standalone-page'
					);
					setViewState({
						kind: 'success',
						stateEpoch: result.data.state_epoch,
						userId: result.data.user_id,
						username: result.data.username,
					});
					void publishAccountRuntimeInvalidation({
						reason: 'email-verification-changed',
						stateEpoch: result.data.state_epoch,
						userId: result.data.user_id,
					}).catch(() => {});
					void refreshAccountStateFromInvalidation().catch(() => {});
					return;
				}
				if (result.message === 'email-verification-token-used') {
					trackEvent.withoutInteractionCount(
						trackEvent.category.error,
						'account.emailVerification.confirmFailed',
						result.message
					);
					setViewState({ kind: 'used', username: '' });
					return;
				}
				if (result.message === 'account-disabled') {
					trackEvent.withoutInteractionCount(
						trackEvent.category.error,
						'account.emailVerification.confirmFailed',
						result.message
					);
					setViewState({ kind: 'account-disabled' });
					return;
				}
				if (result.message === 'email-verification-email-conflict') {
					trackEvent.withoutInteractionCount(
						trackEvent.category.error,
						'account.emailVerification.confirmFailed',
						result.message
					);
					setViewState({ kind: 'email-conflict' });
					return;
				}
				if (result.message === 'email-verification-invalid-token') {
					trackEvent.withoutInteractionCount(
						trackEvent.category.error,
						'account.emailVerification.confirmFailed',
						result.message
					);
					setViewState({ kind: 'invalid' });
					return;
				}
				trackEvent.withoutInteractionCount(
					trackEvent.category.error,
					'account.emailVerification.confirmFailed',
					result.message
				);
				setViewState({ kind: 'temporary' });
			})
			.catch(() => {
				trackEvent.withoutInteractionCount(
					trackEvent.category.error,
					'account.emailVerification.confirmFailed',
					'unknown'
				);
				setViewState({ kind: 'temporary' });
			});
	}, [token]);

	const handleContinue = useCallback(() => {
		if (isContinuing || viewState.kind !== 'success') {
			return;
		}
		trackEvent(
			trackEvent.category.click,
			'account.emailVerification.continue',
			'standalone-page'
		);
		setIsContinuing(true);
		void refreshAccountStateFromInvalidation()
			.then(() => {
				const latestUser = accountStore.shared.user.get();
				if (
					latestUser?.id === viewState.userId &&
					latestUser.email_verification.status === 'verified'
				) {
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
					}).catch(() => {});
				}
			})
			.catch(() => {
				// The destination page performs its own account bootstrap.
			})
			.finally(() => {
				router.replace('/');
			});
	}, [isContinuing, router, viewState]);

	if (viewState.kind === 'success') {
		return (
			<div className="min-h-main-content text-foreground">
				<OAuthAuthorizePanel
					icon={faCircleCheck}
					subtitle={t('emailVerification.confirm.successBody')}
					title={t('emailVerification.confirm.successTitle')}
				>
					<OAuthAuthorizeDetailList>
						<OAuthAuthorizeDetailRow
							label={t('emailVerification.confirm.username')}
							value={viewState.username}
						/>
					</OAuthAuthorizeDetailList>
					<div className="flex flex-col-reverse gap-2 border-t border-default-200/80 pt-4 sm:flex-row sm:justify-end">
						<Button
							className="w-full sm:w-auto sm:min-w-40"
							color="primary"
							isDisabled={isContinuing}
							isLoading={isContinuing}
							type="button"
							variant="flat"
							onPress={handleContinue}
						>
							{t('emailVerification.success.action', {
								shortName,
							})}
						</Button>
					</div>
				</OAuthAuthorizePanel>
			</div>
		);
	}

	if (viewState.kind === 'confirm' || viewState.kind === 'submitting') {
		const isSubmitting = viewState.kind === 'submitting';
		const confirmState =
			initialState.kind === 'confirm' ? initialState : null;

		return (
			<div className="min-h-main-content text-foreground">
				<OAuthAuthorizePanel
					icon={faEnvelope}
					subtitle={t('emailVerification.confirm.subtitle')}
					title={t('emailVerification.confirm.title')}
				>
					<OAuthAuthorizeDetailList>
						<OAuthAuthorizeDetailRow
							label={t('emailVerification.confirm.username')}
							value={confirmState?.username ?? ''}
						/>
						<OAuthAuthorizeDetailRow
							label={t('emailVerification.confirm.email')}
							value={confirmState?.email ?? ''}
						/>
					</OAuthAuthorizeDetailList>
					<OAuthAuthorizeNotice>
						{t('emailVerification.confirm.safe')}
					</OAuthAuthorizeNotice>
					<div className="flex flex-wrap-reverse gap-2 sm:justify-end [&>button]:grow [&>button]:basis-0 sm:[&>button]:grow-0 sm:[&>button]:basis-auto">
						<Button
							isDisabled={isSubmitting}
							type="button"
							variant="flat"
							onPress={() => {
								trackEvent(
									trackEvent.category.click,
									'account.emailVerification.cancel',
									'standalone-page'
								);
								router.push('/');
							}}
						>
							{tAccount('account.manager.confirm.cancel')}
						</Button>
						<Button
							color="primary"
							isDisabled={isSubmitting}
							isLoading={isSubmitting}
							variant="flat"
							onPress={handleConfirm}
						>
							{t('emailVerification.confirm.action')}
						</Button>
					</div>
				</OAuthAuthorizePanel>
			</div>
		);
	}

	const errorCopy =
		viewState.kind === 'used'
			? {
					body: <>{t('emailVerification.confirm.usedBody')}</>,
					title: t('emailVerification.confirm.usedTitle'),
				}
			: viewState.kind === 'account-disabled'
				? {
						body: (
							<>
								{t(
									'emailVerification.confirm.accountDisabledBodyPrefix'
								)}
								<AccountSupportLink
									className="text-small leading-5"
									eventContext="email-verification"
								/>
							</>
						),
						title: t(
							'emailVerification.confirm.accountDisabledTitle'
						),
					}
				: viewState.kind === 'email-conflict'
					? {
							body: (
								<>
									{t(
										'emailVerification.confirm.conflictBody'
									)}
								</>
							),
							title: t('emailVerification.confirm.conflictTitle'),
						}
					: viewState.kind === 'feature-unavailable'
						? {
								body: (
									<>
										{t(
											'emailVerification.confirm.featureUnavailableBody'
										)}
									</>
								),
								title: t(
									'emailVerification.confirm.featureUnavailableTitle'
								),
							}
						: viewState.kind === 'temporary'
							? {
									body: (
										<>
											{t(
												'emailVerification.confirm.temporaryBody'
											)}
										</>
									),
									title: t(
										'emailVerification.confirm.temporaryTitle'
									),
								}
							: {
									body: (
										<>
											{t(
												'emailVerification.confirm.invalidBody'
											)}
										</>
									),
									title: t(
										'emailVerification.confirm.invalidTitle'
									),
								};

	return (
		<div className="min-h-main-content text-foreground">
			<OAuthAuthorizePanel
				icon={faTriangleExclamation}
				subtitle={t('emailVerification.confirm.errorSubtitle')}
				tone="warning"
				title={errorCopy.title}
			>
				<OAuthAuthorizeNotice
					icon={authorizePanelIcons.error}
					tone="warning"
				>
					{errorCopy.body}
				</OAuthAuthorizeNotice>
				{viewState.kind === 'temporary' ? (
					<Button
						color="primary"
						type="button"
						variant="flat"
						onPress={() => {
							trackEvent(
								trackEvent.category.click,
								'account.emailVerification.retry',
								'standalone-page'
							);
							globalThis.location.reload();
						}}
					>
						{t('emailVerification.confirm.retry')}
					</Button>
				) : null}
			</OAuthAuthorizePanel>
		</div>
	);
});
