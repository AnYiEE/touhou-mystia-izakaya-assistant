'use client';

import { faPlug, faRotate } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { memo } from 'react';

import Button from '@/design/ui/components/button';
import Tooltip from '@/design/ui/components/tooltip';

import AccountConfirmButton from '@/features/account/client/components/AccountConfirmButton';
import { accountMessages } from '@/features/account/client/messages';
import type { IAccountOAuthGrant } from '@/features/account/contracts';
import FeatureAccessNotice from '@/features/featureAccess/client/components/FeatureAccessNotice';

import { useI18n } from '@/shared/i18n/useI18n';

import {
	AccountAnimatedList,
	AccountAnimatedListItem,
} from './accountPanelLayout';
import { ACCOUNT_MANAGER_STATUS_LABEL_KEYS } from './copy';

interface IAccountOAuthGrantsPanelProps {
	csrfToken: string | null;
	handleRefreshOAuthGrants: () => void;
	handleRevokeOAuthGrant: () => void;
	handleRevokeOAuthGrantCancel: () => void;
	handleRevokeOAuthGrantOpen: (clientId: string) => void;
	isOAuthGrantListLoading: boolean;
	isOAuthGrantsReady: boolean;
	isSubmitting: boolean;
	revokeTargetClientId: string | null;
	revokingClientId: string | null;
	visibleOAuthGrants: IAccountOAuthGrant[];
}

export default memo<IAccountOAuthGrantsPanelProps>(
	function AccountOAuthGrantsPanel(props) {
		const { t } = useI18n(accountMessages);

		const {
			csrfToken,
			handleRefreshOAuthGrants,
			handleRevokeOAuthGrant,
			handleRevokeOAuthGrantCancel,
			handleRevokeOAuthGrantOpen,
			isOAuthGrantListLoading,
			isOAuthGrantsReady,
			isSubmitting,
			revokeTargetClientId,
			revokingClientId,
			visibleOAuthGrants,
		} = props;

		return (
			<div className="mt-4 space-y-2.5 border-t border-default-200/80 pt-4">
				<div className="flex min-h-8 items-center justify-between gap-3">
					<div className="flex min-w-0 items-center gap-2">
						<FontAwesomeIcon
							icon={faPlug}
							className="w-4 text-primary-600"
						/>
						<span className="text-small font-medium text-foreground-700">
							{t('account.manager.oauthGrants.title')}
						</span>
					</div>
					<Tooltip
						showArrow
						content={t('account.manager.oauthGrants.refresh')}
						placement="left"
					>
						<span className="inline-flex shrink-0">
							<Button
								isIconOnly
								aria-label={t(
									'account.manager.oauthGrants.refresh'
								)}
								className="h-8 w-8 min-w-8 text-primary-600"
								isDisabled={isSubmitting}
								isLoading={isOAuthGrantListLoading}
								radius="full"
								size="sm"
								spinner={
									<FontAwesomeIcon
										icon={faRotate}
										className="h-3.5 w-3.5 animate-spin"
									/>
								}
								variant="light"
								onPress={handleRefreshOAuthGrants}
							>
								<FontAwesomeIcon
									icon={faRotate}
									className="h-3.5 w-3.5"
								/>
							</Button>
						</span>
					</Tooltip>
				</div>
				<FeatureAccessNotice moduleKey="oauth.use" />
				<AccountAnimatedList>
					{isOAuthGrantListLoading && !isOAuthGrantsReady ? (
						<AccountAnimatedListItem key="status">
							<p className="text-small leading-5 text-foreground-500">
								{t(
									ACCOUNT_MANAGER_STATUS_LABEL_KEYS.readingOAuthGrants
								)}
							</p>
						</AccountAnimatedListItem>
					) : visibleOAuthGrants.length === 0 ? (
						<AccountAnimatedListItem key="status">
							<p className="text-small leading-5 text-foreground-500">
								{t(
									ACCOUNT_MANAGER_STATUS_LABEL_KEYS.noOAuthGrants
								)}
							</p>
						</AccountAnimatedListItem>
					) : (
						visibleOAuthGrants.map((grant) => (
							<AccountAnimatedListItem key={grant.client.id}>
								<div className="flex items-center justify-between gap-2 rounded-medium border border-default-200 bg-default-50/40 px-3 py-2">
									<div className="min-w-0 flex-1 space-y-1">
										<p className="break-words text-small font-medium text-foreground-700">
											{grant.client.name}
										</p>
										<p
											className="break-words text-tiny text-foreground-500"
											title={grant.client.id}
										>
											{grant.client.id}
										</p>
									</div>
									<Tooltip
										showArrow
										content={t(
											'account.manager.oauthGrants.revoke'
										)}
										placement="left"
									>
										<span className="inline-flex shrink-0">
											<AccountConfirmButton
												ariaLabel={t(
													'account.manager.oauthGrants.revoke'
												)}
												buttonLabel={t(
													'account.manager.oauthGrants.revoke'
												)}
												className="h-8 w-8 min-w-8 justify-center text-warning-600"
												color="warning"
												confirmLabel={t(
													'account.manager.oauthGrants.confirmRevoke'
												)}
												fullWidth={false}
												icon={faPlug}
												isDisabled={
													isSubmitting ||
													csrfToken === null
												}
												isIconOnly
												isLoading={
													isSubmitting &&
													revokingClientId ===
														grant.client.id
												}
												isOpen={
													revokeTargetClientId ===
													grant.client.id
												}
												radius="full"
												size="sm"
												onCancel={
													handleRevokeOAuthGrantCancel
												}
												onConfirm={
													handleRevokeOAuthGrant
												}
												onOpenChange={(isOpen) => {
													if (isOpen) {
														handleRevokeOAuthGrantOpen(
															grant.client.id
														);
													} else {
														handleRevokeOAuthGrantCancel();
													}
												}}
											/>
										</span>
									</Tooltip>
								</div>
							</AccountAnimatedListItem>
						))
					)}
				</AccountAnimatedList>
			</div>
		);
	}
);
