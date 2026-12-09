'use client';

import { useCallback, useRef, useState } from 'react';

import Button from '@/design/ui/components/button';

import {
	type TAccountTranslate,
	accountMessages,
} from '@/features/account/client/messages';
import {
	checkWorkspaceAccount,
	workspaceStore,
} from '@/features/account/client/workspace/workspaceStore';
import type { IOAuthAuthorizationRequest } from '@/features/account/oauth/contracts';
import { trackEvent } from '@/features/analytics/client/trackEvent';
import { useVibrate } from '@/features/preferences/client/useVibrate';

import { fetchServiceApi } from '@/infrastructure/http/client/fetchServiceApi';
import { ServiceApiError } from '@/infrastructure/http/client/serviceApiError';
import { FILE_TYPE_JSON } from '@/infrastructure/http/mediaTypes';

import { useI18n } from '@/shared/i18n/useI18n';

type TOAuthAuthorizeIntent = 'agree' | 'cancel';

interface IOAuthAuthorizeSubmitResponse {
	redirect_url: string;
}

interface IOAuthAuthorizeControlsProps {
	authorizationRequest: IOAuthAuthorizationRequest;
	expectedUserId: string;
}

function createSubmitErrorMessage(error: unknown, t: TAccountTranslate) {
	if (error instanceof ServiceApiError) {
		if (error.status === 429) {
			return error.retryAfter === null
				? t('account.oauth.status.rateLimited')
				: t('account.oauth.status.rateLimitedWithDelay', {
						seconds: Math.ceil(error.retryAfter),
					});
		}
		if (error.status === 0) {
			return t('account.oauth.status.networkFailed');
		}
	}

	return t('account.oauth.status.invalidRequest');
}

export default function OAuthAuthorizeControls({
	authorizationRequest,
	expectedUserId,
}: IOAuthAuthorizeControlsProps) {
	const { t } = useI18n(accountMessages);
	const vibrate = useVibrate();

	const [message, setMessage] = useState<string | null>(null);
	const [submittingIntent, setSubmittingIntent] =
		useState<TOAuthAuthorizeIntent | null>(null);
	const submitInFlightRef = useRef(false);
	const isAuthReconciled = workspaceStore.isAuthReconciled.use();
	const isReady = workspaceStore.isReady.use();
	const owner = workspaceStore.owner.use();
	const phase = workspaceStore.phase.use();
	const canSubmit =
		isAuthReconciled &&
		isReady &&
		phase === 'ready' &&
		checkWorkspaceAccount(owner, expectedUserId);

	const submit = useCallback(
		(intent: TOAuthAuthorizeIntent) => {
			if (submitInFlightRef.current || !canSubmit) {
				return;
			}

			vibrate();
			submitInFlightRef.current = true;

			trackEvent(
				trackEvent.category.click,
				intent === 'agree'
					? 'oauth.authorize.agree'
					: 'oauth.authorize.cancel'
			);

			setMessage(null);
			setSubmittingIntent(intent);

			void fetchServiceApi<IOAuthAuthorizeSubmitResponse>(
				'/api/v1/account/oauth/authorize',
				{
					body: JSON.stringify({
						authorization: authorizationRequest,
						expected_user_id: expectedUserId,
						intent,
					}),
					headers: { 'Content-Type': FILE_TYPE_JSON },
					method: 'POST',
				}
			)
				.then((result) => {
					location.assign(result.redirect_url);
				})
				.catch((error: unknown) => {
					trackEvent.withoutInteractionCount(
						trackEvent.category.error,
						'oauth.authorize.submitFailed',
						String(
							error instanceof ServiceApiError
								? error.status
								: 'unknown'
						)
					);
					if (
						error instanceof ServiceApiError &&
						(error.status === 401 || error.status === 403)
					) {
						location.reload();
						return;
					}
					setMessage(createSubmitErrorMessage(error, t));
				})
				.finally(() => {
					submitInFlightRef.current = false;
					setSubmittingIntent(null);
				});
		},
		[authorizationRequest, canSubmit, expectedUserId, t, vibrate]
	);

	return (
		<div className="space-y-3 border-t border-default-200/80 pt-4">
			<div className="flex flex-wrap-reverse gap-2 sm:justify-end [&>button]:grow [&>button]:basis-0 sm:[&>button]:grow-0 sm:[&>button]:basis-auto">
				<Button
					className="sm:min-w-24"
					isDisabled={submittingIntent !== null || !canSubmit}
					isLoading={submittingIntent === 'cancel'}
					type="button"
					variant="flat"
					onPress={() => {
						submit('cancel');
					}}
				>
					{t('account.oauth.cancelAction')}
				</Button>
				<Button
					color="primary"
					className="sm:min-w-32"
					isDisabled={submittingIntent !== null || !canSubmit}
					isLoading={submittingIntent === 'agree'}
					type="button"
					variant="flat"
					onPress={() => {
						submit('agree');
					}}
				>
					{t('account.oauth.agreeAction')}
				</Button>
			</div>
			{message === null ? null : (
				<p className="rounded-small bg-danger/10 px-3 py-2 text-small leading-6 text-danger-700 dark:text-danger">
					{message}
				</p>
			)}
		</div>
	);
}
