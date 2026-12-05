'use client';

import {
	faEnvelope,
	faMagnifyingGlass,
	faPause,
	faPlay,
	faShieldHalved,
	faUser,
} from '@fortawesome/free-solid-svg-icons';
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';

import { accountStore } from '@/features/account/client/state/accountStore';
import type {
	IAdminEmailVerificationListData,
	IAdminMeData,
	TAdminEmailVerificationStatus,
} from '@/features/account/contracts';
import {
	fetchAdminMe,
	listAdminEmailVerifications,
	loginAdmin,
	updateAdminEmailVerificationEnabled,
} from '@/features/admin/client/api';
import {
	AdminEmptyState,
	AdminErrorRetryState,
	AdminLoadingState,
	AdminMessage,
} from '@/features/admin/client/components/feedback';
import {
	ADMIN_LIST_DEBOUNCE_MS,
	AdminDropdownFilter,
	AdminFilterActionButton,
	AdminSearchInput,
} from '@/features/admin/client/components/filters';
import { AdminPagination } from '@/features/admin/client/components/pagination';
import {
	AdminFilterPanel,
	AdminMetric,
	AdminMetricPanel,
	AdminPanel,
	AdminPanelTitle,
} from '@/features/admin/client/components/panels';
import {
	AdminHeader,
	AdminHeaderActionButton,
	AdminShell,
} from '@/features/admin/client/components/shell';
import {
	ADMIN_EMAIL_VERIFICATION_STATUS_LABEL_MAP,
	AdminBadge,
	AdminEmailVerificationStatusBadge,
	getAdminEmailVerificationStatus,
} from '@/features/admin/client/components/statusBadges';
import {
	AdminEntityCell,
	AdminTable,
	AdminTableActionGroup,
	AdminTableActionLink,
	AdminTableCell,
	AdminTableHeadCell,
	AdminTableHeader,
	AdminTableHeaderRow,
	AdminTableRow,
} from '@/features/admin/client/components/table';
import { createAdminUserDisplayName } from '@/features/admin/client/components/userPresentation';
import {
	clearAdminSession,
	isAdminSessionInvalidResult,
} from '@/features/admin/client/session';
import { AdminLoginPanel } from '@/features/admin/client/users/AdminLoginPanel';
import type { IAdminEmailVerificationPageInitialData } from '@/features/admin/contracts';
import {
	createAdminHref,
	getAdminUserDetailHref,
} from '@/features/admin/navigation';
import { trackEvent } from '@/features/analytics/client/trackEvent';

import {
	ADMIN_EMAIL_VERIFICATION_SEND_STATUS_LABEL_MAP,
	formatAdminEmailVerificationTimestamp,
	getAdminEmailVerificationSendTone,
} from './presentation';

const VERIFICATION_OPTIONS = [
	{ label: '全部邮箱状态', value: '' },
	{
		label: ADMIN_EMAIL_VERIFICATION_STATUS_LABEL_MAP.unverified,
		value: 'unverified',
	},
	{
		label: ADMIN_EMAIL_VERIFICATION_STATUS_LABEL_MAP.pending,
		value: 'pending',
	},
	{
		label: ADMIN_EMAIL_VERIFICATION_STATUS_LABEL_MAP.verified,
		value: 'verified',
	},
	{ label: ADMIN_EMAIL_VERIFICATION_STATUS_LABEL_MAP.admin, value: 'admin' },
] as const;

const SEND_OPTIONS = [
	{ label: '全部发送状态', value: '' },
	{ label: '有发送成功记录', value: 'succeeded' },
	{ label: '有发送失败记录', value: 'failed' },
] as const;

export default function AdminEmailVerificationClient({
	initialData,
}: {
	initialData: IAdminEmailVerificationPageInitialData;
}) {
	const [admin, setAdmin] = useState<IAdminMeData | null>(initialData.admin);
	const [authStatus, setAuthStatus] = useState(initialData.authStatus);
	const [isAuthLoading, setIsAuthLoading] = useState(false);
	const [username, setUsername] = useState('');
	const [password, setPassword] = useState('');
	const [list, setList] = useState<IAdminEmailVerificationListData | null>(
		initialData.emailVerificationList
	);
	const [message, setMessage] = useState<string | null>(initialData.message);
	const [page, setPage] = useState(initialData.page);
	const [pageInput, setPageInput] = useState(String(initialData.page));
	const [query, setQuery] = useState(initialData.query);
	const [queryInput, setQueryInput] = useState(initialData.query);
	const [verificationStatus, setVerificationStatus] = useState<
		TAdminEmailVerificationStatus | ''
	>(initialData.emailVerificationStatus);
	const [sendStatus, setSendStatus] = useState<'' | 'failed' | 'succeeded'>(
		initialData.sendStatus
	);
	const [isLoading, setIsLoading] = useState(false);
	const requestIdRef = useRef(0);
	const queryTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
	const filtersRef = useRef({ page, query, sendStatus, verificationStatus });
	const pathname = usePathname();
	const router = useRouter();
	filtersRef.current = { page, query, sendStatus, verificationStatus };

	const requestList = useCallback(
		async (
			options: {
				nextPage?: number;
				nextQuery?: string;
				nextSendStatus?: '' | 'failed' | 'succeeded';
				nextVerificationStatus?: TAdminEmailVerificationStatus | '';
			} = {}
		) => {
			const currentFilters = filtersRef.current;
			const nextFilters = {
				page: options.nextPage ?? currentFilters.page,
				query: options.nextQuery ?? currentFilters.query,
				sendStatus: options.nextSendStatus ?? currentFilters.sendStatus,
				verificationStatus:
					options.nextVerificationStatus ??
					currentFilters.verificationStatus,
			};
			filtersRef.current = nextFilters;
			const requestId = requestIdRef.current + 1;
			requestIdRef.current = requestId;
			setIsLoading(true);
			setMessage(null);
			const result = await listAdminEmailVerifications({
				page: nextFilters.page,
				pageSize: 20,
				query: nextFilters.query,
				sendStatus: nextFilters.sendStatus,
				verificationStatus: nextFilters.verificationStatus,
			});
			if (requestIdRef.current !== requestId) {
				return false;
			}
			setIsLoading(false);
			if (result.status === 'error') {
				if (isAdminSessionInvalidResult(result)) {
					clearAdminSession();
					setAdmin(null);
					setList(null);
					setAuthStatus('unauthenticated');
				}
				setMessage(result.displayMessage);
				return false;
			}
			setList(result.data);
			setPage(result.data.page);
			setPageInput(String(result.data.page));
			setMessage(null);
			return true;
		},
		[]
	);

	const handleLogin = useCallback(() => {
		if (username.trim() === '' || password === '') {
			return;
		}
		trackEvent(
			trackEvent.category.click,
			'admin.auth.login',
			'emailVerification'
		);
		setIsAuthLoading(true);
		setMessage(null);
		void loginAdmin({ password, username: username.trim() })
			.then((result) => {
				if (result.status === 'error') {
					setMessage(result.displayMessage);
					return;
				}
				setAdmin(result.data);
				accountStore.shared.adminCsrfToken.set(result.data.csrf_token);
				setAuthStatus('authenticated');
				setPassword('');
				void requestList({ nextPage: 1 });
			})
			.catch(() => {
				setMessage('管理员登录失败');
			})
			.finally(() => {
				setIsAuthLoading(false);
			});
	}, [password, requestList, username]);

	const handleEnabledChange = useCallback(() => {
		if (
			admin === null ||
			list === null ||
			(!list.enabled && !list.mail_configuration_ready)
		) {
			return;
		}
		trackEvent(
			trackEvent.category.click,
			'admin.emailVerification.toggle',
			list.enabled ? 'disabled' : 'enabled'
		);
		setIsLoading(true);
		void updateAdminEmailVerificationEnabled(
			!list.enabled,
			admin.csrf_token
		)
			.then(async (result) => {
				if (result.status === 'error') {
					if (isAdminSessionInvalidResult(result)) {
						clearAdminSession();
						setAdmin(null);
						setList(null);
						setAuthStatus('unauthenticated');
					}
					setMessage(result.displayMessage);
					return;
				}
				if (await requestList()) {
					setMessage(
						result.data.enabled
							? '邮箱验证已启用'
							: '邮箱验证已关闭'
					);
				}
			})
			.finally(() => {
				setIsLoading(false);
			});
	}, [admin, list, requestList]);

	const handleQueryChange = useCallback(
		(value: string) => {
			setQueryInput(value);
			if (queryTimeoutRef.current !== null) {
				clearTimeout(queryTimeoutRef.current);
			}
			queryTimeoutRef.current = setTimeout(() => {
				setQuery(value);
				setPage(1);
				void requestList({ nextPage: 1, nextQuery: value });
			}, 300);
		},
		[requestList]
	);

	const handleVerificationAction = useCallback(
		(value: TAdminEmailVerificationStatus | '') => {
			trackEvent(
				trackEvent.category.click,
				'admin.emailVerification.filterVerificationStatus',
				value
			);
			setVerificationStatus(value);
			setPage(1);
			void requestList({ nextPage: 1, nextVerificationStatus: value });
		},
		[requestList]
	);

	const handleSendAction = useCallback(
		(value: '' | 'failed' | 'succeeded') => {
			trackEvent(
				trackEvent.category.click,
				'admin.emailVerification.filterSendStatus',
				value
			);
			setSendStatus(value);
			setPage(1);
			void requestList({ nextPage: 1, nextSendStatus: value });
		},
		[requestList]
	);

	useEffect(
		() => () => {
			if (queryTimeoutRef.current !== null) {
				clearTimeout(queryTimeoutRef.current);
			}
		},
		[]
	);
	useEffect(() => {
		const nextHref = createAdminHref(pathname, {
			emailVerificationStatus: verificationStatus,
			page,
			query,
			sendStatus,
		});
		if (`${pathname}${location.search}` === nextHref) {
			return;
		}
		const timeoutId = setTimeout(() => {
			router.replace(nextHref, { scroll: false });
		}, ADMIN_LIST_DEBOUNCE_MS);
		return () => {
			clearTimeout(timeoutId);
		};
	}, [page, pathname, query, router, sendStatus, verificationStatus]);

	const metrics = list?.metrics;

	if (authStatus === 'checking') {
		return (
			<AdminLoadingState
				icon={faShieldHalved}
				label="读取管理员登录状态"
				subtitle="正在校验后台访问权限"
				title="邮箱验证"
			/>
		);
	}
	if (authStatus === 'error') {
		return (
			<AdminErrorRetryState
				icon={faShieldHalved}
				message={message}
				subtitle="管理员状态读取失败"
				title="邮箱验证"
				onRetry={() => {
					setAuthStatus('checking');
					void fetchAdminMe()
						.then((result) => {
							if (result.status === 'error') {
								setAuthStatus('error');
								setMessage(result.displayMessage);
								return;
							}
							setAdmin(result.data);
							setAuthStatus('authenticated');
							void requestList({ nextPage: 1 });
						})
						.catch(() => {
							setAuthStatus('error');
							setMessage('管理员状态读取失败');
						});
				}}
			/>
		);
	}
	if (admin === null) {
		return (
			<AdminShell>
				<AdminHeader
					icon={faEnvelope}
					subtitle="管理邮箱验证状态、发送记录和全局开关"
					title="邮箱验证"
				/>
				{initialData.credentialLoginEnabled ? (
					<AdminLoginPanel
						isAdminActionLoading={isAuthLoading}
						message={message}
						password={password}
						trimmedUsername={username.trim()}
						username={username}
						onLogin={handleLogin}
						onPasswordChange={setPassword}
						onUsernameChange={setUsername}
					/>
				) : (
					<AdminPanel className="space-y-3">
						<AdminPanelTitle className="mb-0" icon={faUser}>
							管理员用户ID
						</AdminPanelTitle>
						<p className="text-small">
							请先登录已加入管理员用户ID白名单的普通账号，然后重新访问当前页面。
						</p>
						{message !== null && <AdminMessage message={message} />}
					</AdminPanel>
				)}
			</AdminShell>
		);
	}

	return (
		<AdminShell admin={admin} isNavigationVisible>
			<AdminHeader
				actions={
					<AdminHeaderActionButton
						color={list?.enabled ? 'danger' : 'primary'}
						icon={list?.enabled ? faPause : faPlay}
						isDisabled={
							list === null ||
							isLoading ||
							(!list.enabled && !list.mail_configuration_ready)
						}
						isLoading={isLoading}
						onPress={handleEnabledChange}
					>
						{list?.enabled ? '关闭邮箱验证' : '启用邮箱验证'}
					</AdminHeaderActionButton>
				}
				icon={faEnvelope}
				status={
					list === null ? (
						<AdminBadge>读取中</AdminBadge>
					) : list.enabled ? (
						<AdminBadge tone="success">已启用</AdminBadge>
					) : list.mail_configuration_ready ? (
						<AdminBadge>未启用</AdminBadge>
					) : (
						<AdminBadge tone="danger">配置不可用</AdminBadge>
					)
				}
				subtitle="管理邮箱验证状态、发送记录和全局开关"
				title="邮箱验证"
			/>
			{list !== null &&
				!list.enabled &&
				!list.mail_configuration_ready && (
					<AdminMessage message="发信服务尚未正确配置，因此暂时不能启用邮箱验证。" />
				)}
			<AdminMetricPanel className="sm:grid-cols-2 lg:grid-cols-5">
				<AdminMetric
					label="未验证"
					value={metrics?.unverified_count ?? '—'}
				/>
				<AdminMetric
					label="邮件待确认"
					value={metrics?.pending_count ?? '—'}
				/>
				<AdminMetric
					label="已验证"
					value={metrics?.verified_count ?? '—'}
				/>
				<AdminMetric
					label="管理员人工通过"
					value={metrics?.admin_bypass_count ?? '—'}
				/>
				<AdminMetric
					label="发送失败"
					value={metrics?.failed_send_count ?? '—'}
				/>
			</AdminMetricPanel>

			<AdminFilterPanel icon={faMagnifyingGlass}>
				<AdminSearchInput
					ariaLabel="搜索用户名、昵称或完整邮箱"
					icon={faMagnifyingGlass}
					placeholder="搜索用户名、昵称或完整邮箱"
					trackingEventId="admin.emailVerification.search"
					value={queryInput}
					onValueChange={handleQueryChange}
				/>
				<AdminDropdownFilter
					ariaLabel="筛选邮箱验证状态"
					options={VERIFICATION_OPTIONS}
					value={verificationStatus}
					onAction={handleVerificationAction}
				/>
				<AdminDropdownFilter
					ariaLabel="筛选邮件发送状态"
					options={SEND_OPTIONS}
					value={sendStatus}
					onAction={handleSendAction}
				/>
				<AdminFilterActionButton
					isLoading={isLoading}
					onPress={() => {
						trackEvent(
							trackEvent.category.click,
							'admin.emailVerification.refresh'
						);
						void requestList();
					}}
				>
					刷新
				</AdminFilterActionButton>
			</AdminFilterPanel>

			{message !== null && <AdminMessage message={message} />}

			{list === null || list.records.length === 0 ? (
				<AdminEmptyState icon={faEnvelope} isLoading={list === null}>
					{list === null ? '正在读取邮箱验证记录' : '没有匹配的用户'}
				</AdminEmptyState>
			) : (
				<AdminTable>
					<AdminTableHeader>
						<AdminTableHeaderRow>
							<AdminTableHeadCell>用户名</AdminTableHeadCell>
							<AdminTableHeadCell>邮箱验证</AdminTableHeadCell>
							<AdminTableHeadCell>
								已验证的邮箱
							</AdminTableHeadCell>
							<AdminTableHeadCell>
								待验证的邮箱
							</AdminTableHeadCell>
							<AdminTableHeadCell>最近发送</AdminTableHeadCell>
							<AdminTableHeadCell>最近结果</AdminTableHeadCell>
							<AdminTableHeadCell className="text-right">
								操作
							</AdminTableHeadCell>
						</AdminTableHeaderRow>
					</AdminTableHeader>
					<tbody>
						{list.records.map((record) => {
							const status = getAdminEmailVerificationStatus(
								record.email_verification
							);

							return (
								<AdminTableRow key={record.user.id}>
									<AdminTableCell className="w-72 max-w-72">
										<AdminEntityCell
											className="max-w-64"
											href={getAdminUserDetailHref(
												record.user.id,
												{
													emailVerificationStatus:
														verificationStatus,
													page,
													query,
													returnTo:
														'email-verification',
													sendStatus,
													status: '',
												}
											)}
											id={record.user.id}
											onPress={() => {
												trackEvent(
													trackEvent.category.click,
													'admin.emailVerification.openUser',
													`name:${record.user.id}`
												);
											}}
											title={createAdminUserDisplayName(
												record.user
											)}
										/>
									</AdminTableCell>
									<AdminTableCell isNowrap>
										<AdminEmailVerificationStatusBadge
											status={status}
										/>
									</AdminTableCell>
									<AdminTableCell className="break-all">
										{record.email_verification
											.verified_email ?? '—'}
									</AdminTableCell>
									<AdminTableCell className="break-all">
										{record.email_verification
											.pending_email ?? '—'}
									</AdminTableCell>
									<AdminTableCell isNowrap>
										{formatAdminEmailVerificationTimestamp(
											record.latest_send?.requested_at ??
												null
										)}
									</AdminTableCell>
									<AdminTableCell isNowrap>
										{record.latest_send === null ? (
											'—'
										) : (
											<AdminBadge
												tone={getAdminEmailVerificationSendTone(
													record.latest_send.status
												)}
											>
												{
													ADMIN_EMAIL_VERIFICATION_SEND_STATUS_LABEL_MAP[
														record.latest_send
															.status
													]
												}
											</AdminBadge>
										)}
									</AdminTableCell>
									<AdminTableCell
										isNowrap
										className="text-right"
									>
										<AdminTableActionGroup>
											<AdminTableActionLink
												href={getAdminUserDetailHref(
													record.user.id,
													{
														emailVerificationStatus:
															verificationStatus,
														page,
														query,
														returnTo:
															'email-verification',
														sendStatus,
														status: '',
													}
												)}
												onPress={() => {
													trackEvent(
														trackEvent.category
															.click,
														'admin.emailVerification.openUser',
														`action:${record.user.id}`
													);
												}}
											>
												查看用户
											</AdminTableActionLink>
										</AdminTableActionGroup>
									</AdminTableCell>
								</AdminTableRow>
							);
						})}
					</tbody>
				</AdminTable>
			)}

			<AdminPagination
				currentPage={list?.page ?? page}
				isLoading={isLoading}
				pageInput={pageInput}
				pageSize={list?.page_size}
				totalCount={list?.total_count}
				totalLabel="个用户"
				totalPages={Math.max(1, list?.total_pages ?? 1)}
				trackingEventIds={{
					jump: 'admin.emailVerification.pageJump',
					next: 'admin.emailVerification.pageNext',
					previous: 'admin.emailVerification.pagePrevious',
				}}
				onNextPage={() => {
					const nextPage = page + 1;
					setPage(nextPage);
					setPageInput(String(nextPage));
					void requestList({ nextPage });
				}}
				onPageInputChange={(value) => {
					if (/^\d*$/u.test(value)) {
						setPageInput(value);
					}
				}}
				onPageJumpSubmit={(event) => {
					event.preventDefault();
					const targetPage = Number.parseInt(pageInput, 10);
					if (!Number.isSafeInteger(targetPage) || targetPage < 1) {
						setPageInput(String(page));
						return;
					}
					const nextPage = Math.min(
						targetPage,
						Math.max(1, list?.total_pages ?? targetPage)
					);
					setPage(nextPage);
					setPageInput(String(nextPage));
					void requestList({ nextPage });
				}}
				onPreviousPage={() => {
					const nextPage = Math.max(1, page - 1);
					setPage(nextPage);
					setPageInput(String(nextPage));
					void requestList({ nextPage });
				}}
			/>
		</AdminShell>
	);
}
