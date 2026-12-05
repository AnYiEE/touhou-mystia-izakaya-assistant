'use client';

import { useCallback, useEffect } from 'react';

import Button from '@/design/ui/components/button';
import Heading from '@/design/ui/components/heading';
import Loading from '@/design/ui/components/loading';

import { accountMessages } from '@/features/account/client/messages';
import { accountStore } from '@/features/account/client/state/accountStore';
import {
	cancelGuestAdoption,
	completeGuestAdoption,
} from '@/features/account/client/workspace/lifecycle';
import { workspaceStore } from '@/features/account/client/workspace/workspaceStore';
import { workspaceUiStore } from '@/features/account/client/workspace/workspaceUiStore';
import { trackEvent } from '@/features/analytics/client/trackEvent';

import { useI18n } from '@/shared/i18n/useI18n';

export default function AccountWorkspaceAdoptionPanel() {
	const { t } = useI18n(accountMessages);
	const adoptionStatus = workspaceUiStore.adoptionStatus.use();
	const isSubmitting = adoptionStatus === 'submitting';
	const isFailed = adoptionStatus === 'failed';

	useEffect(() => {
		if (isFailed) {
			trackEvent.withoutInteractionCount(
				trackEvent.category.error,
				'account.workspace.adoptionFailed'
			);
		}
	}, [isFailed]);

	useEffect(() => {
		trackEvent.withoutInteractionCount(
			trackEvent.category.show,
			'account.workspace.adoptionShown'
		);
	}, []);

	const handleRetry = useCallback(() => {
		if (isSubmitting) {
			return;
		}
		trackEvent(
			trackEvent.category.click,
			'account.workspace.retryAdoption'
		);
		void completeGuestAdoption()
			.then((result) => {
				if (result === 'ready') {
					accountStore.closeAccountModalAfterAuthentication();
				}
			})
			.catch(() => {
				workspaceUiStore.adoptionStatus.set('failed');
				workspaceStore.setError('network');
			});
	}, [isSubmitting]);

	const handleCancel = useCallback(() => {
		if (isSubmitting) {
			return;
		}
		trackEvent(
			trackEvent.category.click,
			'account.workspace.cancelAdoption'
		);
		void cancelGuestAdoption().catch(() => {
			workspaceUiStore.adoptionStatus.set('failed');
			workspaceStore.setError('network');
		});
	}, [isSubmitting]);

	return (
		<div className="space-y-4">
			<div>
				<Heading as="h2" className="mb-0" isFirst>
					{t('account.manager.ui.title')}
				</Heading>
				<p className="mt-1 text-small leading-6 text-foreground-600">
					{t(
						isFailed
							? 'account.workspace.adoption.failed'
							: 'account.workspace.adoption.description'
					)}
				</p>
			</div>
			{isFailed ? (
				<div className="flex flex-wrap-reverse gap-2 sm:justify-end [&>button]:grow [&>button]:basis-0 sm:[&>button]:grow-0 sm:[&>button]:basis-auto">
					<Button variant="flat" onPress={handleCancel}>
						{t('account.workspace.adoption.cancel')}
					</Button>
					<Button
						color="primary"
						variant="flat"
						onPress={handleRetry}
					>
						{t('account.workspace.adoption.retry')}
					</Button>
				</div>
			) : (
				<div
					className="flex min-h-24 items-center justify-center"
					role="status"
					aria-live="polite"
				>
					<Loading />
				</div>
			)}
		</div>
	);
}
