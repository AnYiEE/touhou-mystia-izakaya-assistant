'use client';

import {
	faArrowRightFromBracket,
	faDesktop,
	faRotate,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { cn } from '@heroui/theme';
import { memo } from 'react';

import Button from '@/design/ui/components/button';
import TimeAgo from '@/design/ui/components/timeAgo';
import Tooltip from '@/design/ui/components/tooltip';

import AccountConfirmButton from '@/features/account/client/components/AccountConfirmButton';
import { accountMessages } from '@/features/account/client/messages';
import type { IAccountSessionRecord } from '@/features/account/contracts';

import { useI18n } from '@/shared/i18n/useI18n';

import {
	AccountAnimatedList,
	AccountAnimatedListItem,
	formatSessionTimestamp,
} from './accountPanelLayout';
import { ACCOUNT_MANAGER_STATUS_LABEL_KEYS } from './copy';

interface IAccountSessionsPanelProps {
	handleRefreshSessions: () => void;
	handleRevokeSession: () => void;
	handleRevokeSessionCancel: () => void;
	handleRevokeSessionOpen: (sessionId: string) => void;
	isAccountSessionsReady: boolean;
	isSessionListLoading: boolean;
	isSubmitting: boolean;
	revokeTargetSessionId: string | null;
	revokingSessionId: string | null;
	visibleAccountSessions: IAccountSessionRecord[];
}

export default memo<IAccountSessionsPanelProps>(
	function AccountSessionsPanel(props) {
		const { locale, t } = useI18n(accountMessages);

		const {
			handleRefreshSessions,
			handleRevokeSession,
			handleRevokeSessionCancel,
			handleRevokeSessionOpen,
			isAccountSessionsReady,
			isSessionListLoading,
			isSubmitting,
			revokeTargetSessionId,
			revokingSessionId,
			visibleAccountSessions,
		} = props;

		return (
			<div className="mt-4 space-y-2.5 border-t border-default-200/80 pt-4">
				<div className="flex min-h-8 items-center justify-between gap-3">
					<div className="flex min-w-0 items-center gap-2">
						<FontAwesomeIcon
							icon={faDesktop}
							className="w-4 text-primary-600"
						/>
						<span className="text-small font-medium text-foreground-700">
							{t('account.manager.sessions.title')}
						</span>
					</div>
					<Tooltip
						showArrow
						content={t('account.manager.sessions.refresh')}
						placement="left"
					>
						<span className="inline-flex shrink-0">
							<Button
								isIconOnly
								aria-label={t(
									'account.manager.sessions.refresh'
								)}
								className="h-8 w-8 min-w-8 text-primary-600"
								isDisabled={isSubmitting}
								isLoading={isSessionListLoading}
								radius="full"
								size="sm"
								spinner={
									<FontAwesomeIcon
										icon={faRotate}
										className="h-3.5 w-3.5 animate-spin"
									/>
								}
								variant="light"
								onPress={handleRefreshSessions}
							>
								<FontAwesomeIcon
									icon={faRotate}
									className="h-3.5 w-3.5"
								/>
							</Button>
						</span>
					</Tooltip>
				</div>
				<AccountAnimatedList>
					{isSessionListLoading && !isAccountSessionsReady ? (
						<AccountAnimatedListItem key="status">
							<p className="text-small leading-5 text-foreground-500">
								{t(
									ACCOUNT_MANAGER_STATUS_LABEL_KEYS.readingSessions
								)}
							</p>
						</AccountAnimatedListItem>
					) : visibleAccountSessions.length === 0 ? (
						<AccountAnimatedListItem key="status">
							<p className="text-small leading-5 text-foreground-500">
								{t(
									ACCOUNT_MANAGER_STATUS_LABEL_KEYS.noSessions
								)}
							</p>
						</AccountAnimatedListItem>
					) : (
						visibleAccountSessions.map((session) => {
							const isCurrentSession = session.is_current;
							const shouldStackSessionMeta =
								locale === 'en' || locale === 'ja';
							const ipSummary = session.ip_summary;
							let ipSummaryLabel: string;
							switch (ipSummary.kind) {
								case 'direct':
									ipSummaryLabel = t(
										'account.sessions.summary.direct'
									);
									break;
								case 'masked':
									ipSummaryLabel = ipSummary.value;
									break;
								case 'recorded':
									ipSummaryLabel = t(
										'account.sessions.summary.recorded'
									);
									break;
								case 'unknown':
									ipSummaryLabel = t(
										'account.sessions.summary.unknownSource'
									);
									break;
							}
							const userAgent = session.user_agent_summary;
							const browserLabel =
								userAgent.browser ??
								t(
									userAgent.isDeviceUnknown
										? 'account.sessions.summary.unknownDevice'
										: 'account.sessions.summary.browser'
								);
							const userAgentLabel =
								userAgent.platform === null
									? browserLabel
									: `${browserLabel} ⦁ ${userAgent.platform}`;

							return (
								<AccountAnimatedListItem key={session.id}>
									<div
										className={cn(
											'rounded-medium border px-3 py-2',
											isCurrentSession
												? 'border-primary/30 bg-primary/5'
												: 'border-default-200 bg-default-50/40'
										)}
									>
										<div className="space-y-1">
											<div className="flex items-center justify-between gap-3">
												<div className="flex min-w-0 flex-wrap items-center gap-2">
													<p className="min-w-0 truncate text-small font-medium text-foreground-700">
														{isCurrentSession
															? t(
																	'account.manager.sessions.current'
																)
															: t(
																	'account.manager.sessions.other'
																)}
													</p>
												</div>
												{isCurrentSession ? (
													<span className="my-1.5 inline-flex min-w-8 shrink-0 items-center justify-center whitespace-nowrap rounded-full bg-primary/10 px-2 py-1 text-tiny leading-none text-primary-700">
														{t(
															'account.manager.sessions.thisDevice'
														)}
													</span>
												) : (
													<Tooltip
														showArrow
														content={t(
															'account.manager.sessions.revoke'
														)}
														placement="left"
													>
														<span className="inline-flex shrink-0">
															<AccountConfirmButton
																ariaLabel={t(
																	'account.manager.sessions.revoke'
																)}
																buttonLabel={t(
																	'account.manager.sessions.revoke'
																)}
																className="h-8 w-8 min-w-8 justify-center text-warning-600"
																color="warning"
																confirmLabel={t(
																	'account.manager.sessions.confirmRevoke'
																)}
																fullWidth={
																	false
																}
																icon={
																	faArrowRightFromBracket
																}
																isDisabled={
																	isSubmitting
																}
																isIconOnly
																isLoading={
																	isSubmitting &&
																	revokingSessionId ===
																		session.id
																}
																isOpen={
																	revokeTargetSessionId ===
																	session.id
																}
																radius="full"
																size="sm"
																onCancel={
																	handleRevokeSessionCancel
																}
																onConfirm={
																	handleRevokeSession
																}
																onOpenChange={(
																	isOpen
																) => {
																	if (
																		isOpen
																	) {
																		handleRevokeSessionOpen(
																			session.id
																		);
																	} else {
																		handleRevokeSessionCancel();
																	}
																}}
															/>
														</span>
													</Tooltip>
												)}
											</div>
											<div className="min-w-0 space-y-1">
												<p className="break-words text-tiny text-foreground-500">
													{userAgentLabel}
												</p>
												<p
													className="break-words text-tiny text-foreground-500"
													title={formatSessionTimestamp(
														session.last_seen_at,
														locale
													)}
												>
													{t(
														'account.manager.sessions.lastActive'
													)}
													<TimeAgo
														timestamp={
															session.last_seen_at
														}
													/>
													{!shouldStackSessionMeta && (
														<>
															<span className="mx-1">
																&nbsp;
															</span>
															{t(
																'account.manager.sessions.source'
															)}
															{ipSummaryLabel}
														</>
													)}
												</p>
												{shouldStackSessionMeta && (
													<p className="break-words text-tiny text-foreground-500">
														{t(
															'account.manager.sessions.source'
														)}
														{ipSummaryLabel}
													</p>
												)}
												<p className="break-words text-tiny text-foreground-500">
													{t(
														'account.manager.sessions.createdAt'
													)}
													{formatSessionTimestamp(
														session.created_at,
														locale
													)}
												</p>
											</div>
										</div>
									</div>
								</AccountAnimatedListItem>
							);
						})
					)}
				</AccountAnimatedList>
			</div>
		);
	}
);
