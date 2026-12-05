'use client';

import {
	faArrowLeft,
	faRightFromBracket,
	faRightToBracket,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useCallback, useEffect, useState } from 'react';

import Button from '@/design/ui/components/button';
import Heading from '@/design/ui/components/heading';

import LegalStatement from '@/features/about/client/components/LegalStatement';
import AccountConfirmButton from '@/features/account/client/components/AccountConfirmButton';
import AccountManager from '@/features/account/client/components/accountManager/AccountManager';
import { accountMessages } from '@/features/account/client/messages';
import {
	completeAccountMismatchExit,
	completeExpiredSessionLogout,
} from '@/features/account/client/workspace/lifecycle';
import {
	captureAccountWorkspace,
	workspaceStore,
} from '@/features/account/client/workspace/workspaceStore';
import { workspaceUiStore } from '@/features/account/client/workspace/workspaceUiStore';
import { trackEvent } from '@/features/analytics/client/trackEvent';
import { CoordinatedModal } from '@/features/overlays/client';

import { useI18n } from '@/shared/i18n/useI18n';

import { ACCOUNT_MODAL_CLASS_NAMES } from './accountModalSpacing';

const SESSION_MODAL_COORDINATION = { id: 'account.session-required' } as const;
const LEGAL_MODAL_COORDINATION = { id: 'account.legal-required' } as const;

type TSessionView = 'choice' | 'relogin';

export default function AccountWorkspaceSessionModal({
	passwordResetEnabled,
}: {
	passwordResetEnabled: boolean;
}) {
	const { t } = useI18n(accountMessages);
	const blocker = workspaceStore.blocker.use();
	const isReady = workspaceStore.isReady.use();
	const phase = workspaceStore.phase.use();
	const isAuthRequestPending = workspaceUiStore.isAuthRequestPending.use();
	const [view, setView] = useState<TSessionView>('choice');
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [isConfirmOpen, setIsConfirmOpen] = useState(false);
	const [message, setMessage] = useState<string | null>(null);

	useEffect(() => {
		setView('choice');
		setIsConfirmOpen(false);
		setMessage(null);
	}, [blocker, phase]);

	const handleLogout = useCallback(() => {
		if (isSubmitting || blocker === null) {
			return;
		}
		trackEvent(
			trackEvent.category.click,
			'account.workspace.exitAndReset',
			blocker
		);
		setIsSubmitting(true);
		setMessage(null);
		const expected = captureAccountWorkspace();
		const operation =
			blocker === 'account-mismatch'
				? completeAccountMismatchExit(expected)
				: completeExpiredSessionLogout(expected);
		void operation
			.then((result) => {
				if (result !== 'guest') {
					trackEvent.withoutInteractionCount(
						trackEvent.category.error,
						'account.workspace.sessionLogoutFailed',
						typeof result === 'string'
							? result
							: `${result.status}:${result.message}`
					);
					setIsConfirmOpen(false);
					setMessage(t('account.client.logoutFailed'));
				}
			})
			.catch(() => {
				trackEvent.withoutInteractionCount(
					trackEvent.category.error,
					'account.workspace.sessionLogoutFailed',
					'exception'
				);
				setIsConfirmOpen(false);
				setMessage(t('account.client.logoutFailed'));
			})
			.finally(() => {
				setIsSubmitting(false);
			});
	}, [blocker, isSubmitting, t]);

	const handleRelogin = useCallback(() => {
		trackEvent(trackEvent.category.click, 'account.workspace.relogin');
		setMessage(null);
		setView('relogin');
	}, []);

	const handleBack = useCallback(() => {
		trackEvent(trackEvent.category.click, 'account.workspace.back');
		setMessage(null);
		setView('choice');
	}, []);

	const isOpen =
		blocker !== null && !isReady && phase !== 'password-required';
	const isMismatch = blocker === 'account-mismatch';

	useEffect(() => {
		if (isOpen) {
			trackEvent.withoutInteractionCount(
				trackEvent.category.show,
				'account.workspace.sessionModalShown',
				isMismatch ? 'mismatch' : 'session'
			);
		}
	}, [isMismatch, isOpen]);

	const title = isMismatch
		? t('account.workspace.session.mismatchTitle')
		: t('account.workspace.session.sessionTitle');
	const description = isMismatch
		? t('account.workspace.session.mismatchDescription')
		: t('account.workspace.session.sessionDescription');
	const exitHint = isMismatch
		? t('account.workspace.session.mismatchExitHint')
		: t('account.workspace.session.sessionExitHint');
	const reloginLabel = t('account.workspace.session.reloginOriginal');
	const exitLabel = t('account.workspace.session.exitAndReset');

	return (
		<CoordinatedModal
			aria-label={title}
			classNames={ACCOUNT_MODAL_CLASS_NAMES}
			coordination={SESSION_MODAL_COORDINATION}
			hideCloseButton
			isKeyboardDismissDisabled
			isOpen={isOpen}
			isDismissable={false}
		>
			<div className="px-1.5">
				{view === 'choice' ? (
					<div className="space-y-4">
						<div>
							<Heading as="h2" className="mb-0" isFirst>
								{title}
							</Heading>
							<p className="mt-1 text-small leading-6 text-foreground-600">
								{description}
							</p>
						</div>
						<div className="flex flex-wrap-reverse gap-2 sm:justify-end [&>button]:grow [&>button]:basis-0 sm:[&>button]:grow-0 sm:[&>button]:basis-auto">
							<AccountConfirmButton
								buttonLabel={exitLabel}
								className="justify-center"
								color="danger"
								confirmLabel={t(
									'account.workspace.session.confirmExit'
								)}
								description={exitHint}
								fullWidth={false}
								icon={faRightFromBracket}
								isDisabled={isSubmitting}
								isInline
								isLoading={isSubmitting}
								isOpen={isConfirmOpen}
								onCancel={() => {
									if (!isSubmitting) {
										setIsConfirmOpen(false);
									}
								}}
								onConfirm={handleLogout}
								onOpenChange={(nextOpen) => {
									if (!isSubmitting) {
										setIsConfirmOpen(nextOpen);
									}
								}}
							/>
							<Button
								className="justify-center"
								color="primary"
								isDisabled={isSubmitting}
								startContent={
									<FontAwesomeIcon
										icon={faRightToBracket}
										className="w-4"
									/>
								}
								variant="flat"
								onPress={handleRelogin}
							>
								{reloginLabel}
							</Button>
						</div>
						{message !== null && (
							<p
								className="text-small text-danger-600 dark:text-danger"
								role="alert"
							>
								{message}
							</p>
						)}
					</div>
				) : (
					<div className="space-y-3">
						<div>
							<Button
								isDisabled={isAuthRequestPending}
								startContent={
									<FontAwesomeIcon
										icon={faArrowLeft}
										className="w-3.5"
									/>
								}
								size="sm"
								variant="light"
								onPress={handleBack}
							>
								{t('account.workspace.session.back')}
							</Button>
						</div>
						<AccountManager
							authPurpose="required-account"
							passwordResetEnabled={passwordResetEnabled}
						/>
					</div>
				)}
			</div>
		</CoordinatedModal>
	);
}

export function AccountWorkspaceLegalRequiredModal() {
	const blocker = workspaceStore.blocker.use();
	const isOpen = workspaceUiStore.isLegalRequiredOpen.use();

	useEffect(() => {
		if (isOpen) {
			trackEvent.withoutInteractionCount(
				trackEvent.category.show,
				'account.legalRequiredShown'
			);
		}
	}, [isOpen]);

	useEffect(() => {
		if (blocker === null) {
			workspaceUiStore.isLegalRequiredOpen.set(false);
		}
	}, [blocker]);

	return (
		<CoordinatedModal
			classNames={ACCOUNT_MODAL_CLASS_NAMES}
			coordination={{
				...LEGAL_MODAL_COORDINATION,
				canActivate: () => blocker !== null,
			}}
			isOpen={isOpen}
			onClose={() => {
				workspaceUiStore.isLegalRequiredOpen.set(false);
			}}
			size="2xl"
		>
			<div className="px-1.5">
				<LegalStatement />
			</div>
		</CoordinatedModal>
	);
}
