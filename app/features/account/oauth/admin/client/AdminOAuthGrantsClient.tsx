'use client';

import {
	faClock,
	faListCheck,
	faMagnifyingGlass,
	faShieldHalved,
	faUserSlash,
} from '@fortawesome/free-solid-svg-icons';
import { usePathname, useRouter } from 'next/navigation';
import {
	type SyntheticEvent,
	memo,
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
} from 'react';

import TimeAgo from '@/design/ui/components/timeAgo';

import { type TUserStatus } from '@/domain/account/contracts';

import type {
	IAdminMeData,
	IAdminOAuthGrantListData,
	IAdminOAuthGrantMutationData,
} from '@/features/account/contracts';
import type { IAdminOAuthGrantsInitialData } from '@/features/account/oauth/admin/contracts';
import {
	ADMIN_OAUTH_GRANT_CLIENT_STATUS_FILTER_OPTIONS,
	ADMIN_OAUTH_GRANT_USER_STATUS_FILTER_OPTIONS,
	ADMIN_OAUTH_MESSAGE_MAP,
	createAdminOAuthGrantBatchResultMessage,
} from '@/features/account/oauth/admin/copy';
import { fetchAdminMe } from '@/features/admin/client/api';
import { AdminConfirmButton } from '@/features/admin/client/components/confirmation';
import {
	AdminAuthRequiredState,
	AdminEmptyState,
	AdminLoadingState,
	AdminMessage,
} from '@/features/admin/client/components/feedback';
import {
	ADMIN_LIST_DEBOUNCE_MS,
	AdminAdvancedFilterPopover,
	AdminDropdownFilter,
	AdminFilterActionButton,
	AdminFilterReferencePanel,
	AdminSearchInput,
	adminAdvancedFilterInputClassNames,
} from '@/features/admin/client/components/filters';
import { AdminInput } from '@/features/admin/client/components/forms';
import { AdminPagination } from '@/features/admin/client/components/pagination';
import {
	AdminActionBar,
	AdminFilterPanel,
	AdminMetric,
	AdminMetricPanel,
} from '@/features/admin/client/components/panels';
import {
	AdminHeader,
	AdminShell,
} from '@/features/admin/client/components/shell';
import { AdminStatusBadge } from '@/features/admin/client/components/statusBadges';
import {
	AdminEntityCell,
	AdminTable,
	AdminTableActionGroup,
	AdminTableCell,
	AdminTableHeadCell,
	AdminTableHeader,
	AdminTableHeaderRow,
	AdminTableRow,
} from '@/features/admin/client/components/table';
import { createAdminUserDisplayName } from '@/features/admin/client/components/userPresentation';
import {
	createAdminPageInputValue,
	parseAdminPageInput,
} from '@/features/admin/client/inputValues';
import {
	clearAdminSession,
	isAdminSessionInvalidResult,
} from '@/features/admin/client/session';
import type { TAdminApiResult } from '@/features/admin/contracts';
import {
	ADMIN_MESSAGE_MAP,
	ADMIN_STATUS_LABEL_MAP,
} from '@/features/admin/copy';
import { createAdminHref } from '@/features/admin/navigation';
import { trackEvent } from '@/features/analytics/client/trackEvent';

import { listAdminOAuthGrants, revokeAdminOAuthGrant } from './api/grants';
import { AdminOAuthClientStatusBadge } from './components/statusBadges';

type TClientStatusFilter = '' | 'active' | 'disabled';
type TUserStatusFilter = '' | TUserStatus;
type TConfirmAction = 'revoke-selected' | `revoke:${string}` | null;

const pageInputRegexp = /^\d*$/u;

function createGrantSelectionKey(clientId: string, userId: string) {
	return JSON.stringify([clientId, userId]);
}

function parseGrantSelectionKey(key: string) {
	try {
		const value: unknown = JSON.parse(key);
		if (
			Array.isArray(value) &&
			value.length === 2 &&
			typeof value[0] === 'string' &&
			typeof value[1] === 'string'
		) {
			return { clientId: value[0], userId: value[1] };
		}
	} catch {
		return null;
	}

	return null;
}

const grantFilterReferenceGroups = [
	{
		label: '客户端状态',
		values: ADMIN_OAUTH_GRANT_CLIENT_STATUS_FILTER_OPTIONS.filter(
			(option) => option.value !== ''
		).map((option) => ({ label: option.label, value: option.value })),
	},
	{
		label: '用户状态',
		values: ADMIN_OAUTH_GRANT_USER_STATUS_FILTER_OPTIONS.filter(
			(option) => option.value !== ''
		).map((option) => ({ label: option.label, value: option.value })),
	},
] as const;

function summarizeGrantRevocationBatch<TData>(
	keys: string[],
	results: Array<PromiseSettledResult<TAdminApiResult<TData>>>
) {
	const successfulKeys: string[] = [];
	const failedKeys: string[] = [];
	let firstApiError: Extract<TAdminApiResult, { status: 'error' }> | null =
		null;
	let firstFailureMessage: string | null = null;

	for (const [index, result] of results.entries()) {
		const key = keys[index];
		if (key === undefined) {
			continue;
		}

		if (result.status === 'rejected') {
			failedKeys.push(key);
			firstFailureMessage ??= Error.isError(result.reason)
				? result.reason.message
				: ADMIN_OAUTH_MESSAGE_MAP.grantBatchRevokeFailed;
			continue;
		}

		if (result.value.status === 'ok') {
			successfulKeys.push(key);
			continue;
		}

		failedKeys.push(key);
		firstApiError ??= result.value;
		firstFailureMessage ??= result.value.displayMessage;
	}

	return { failedKeys, firstApiError, firstFailureMessage, successfulKeys };
}

interface IAdminOAuthGrantsClientProps {
	initialData: IAdminOAuthGrantsInitialData;
}

interface IAdminOAuthGrantRowProps {
	confirmAction: TConfirmAction;
	grant: IAdminOAuthGrantListData['grants'][number];
	initialNowTimestamp: number;
	isMutating: boolean;
	isSelected: boolean;
	onOpenChange: (action: TConfirmAction) => void;
	onRevoke: (clientId: string, userId: string) => void;
	onSelectChange: (key: string, selected: boolean) => void;
	revokingKey: string | null;
}

const AdminOAuthGrantRow = memo<IAdminOAuthGrantRowProps>(
	function AdminOAuthGrantRow({
		confirmAction,
		grant,
		initialNowTimestamp,
		isMutating,
		isSelected,
		onOpenChange,
		onRevoke,
		onSelectChange,
		revokingKey,
	}) {
		const rowKey = createGrantSelectionKey(grant.client.id, grant.user.id);
		const confirmActionKey: TConfirmAction = `revoke:${rowKey}`;
		const isRevokingCurrentRow = revokingKey === rowKey;

		return (
			<AdminTableRow>
				<AdminTableCell isNowrap>
					<input
						aria-label={`选择${grant.client.id}/${grant.user.id}`}
						checked={isSelected}
						className="h-4 w-4 accent-primary"
						disabled={isMutating}
						type="checkbox"
						onChange={(event) => {
							onSelectChange(rowKey, event.currentTarget.checked);
						}}
					/>
				</AdminTableCell>
				<AdminTableCell>
					<AdminEntityCell
						href={`/admin/oauth/${encodeURIComponent(grant.client.id)}`}
						id={grant.client.id}
						title={grant.client.name}
						onPress={() => {
							trackEvent(
								trackEvent.category.click,
								'admin.oauth.grant.openClient',
								grant.client.id
							);
						}}
					/>
				</AdminTableCell>
				<AdminTableCell isNowrap>
					<AdminOAuthClientStatusBadge
						disabledAt={grant.client.disabled_at}
					/>
				</AdminTableCell>
				<AdminTableCell>
					<AdminEntityCell
						href={`/admin/users/${encodeURIComponent(grant.user.id)}`}
						id={grant.user.id}
						title={createAdminUserDisplayName(grant.user)}
						onPress={() => {
							trackEvent(
								trackEvent.category.click,
								'admin.oauth.grant.openUser',
								grant.user.id
							);
						}}
					/>
				</AdminTableCell>
				<AdminTableCell isNowrap>
					<AdminStatusBadge status={grant.user.status} />
				</AdminTableCell>
				<AdminTableCell isNowrap>
					<TimeAgo
						initialNowTimestamp={initialNowTimestamp}
						timestamp={grant.created_at}
					/>
				</AdminTableCell>
				<AdminTableCell isNowrap>
					<TimeAgo
						initialNowTimestamp={initialNowTimestamp}
						timestamp={grant.updated_at}
					/>
				</AdminTableCell>
				<AdminTableCell isNowrap className="text-right">
					<AdminTableActionGroup>
						<AdminConfirmButton
							color="danger"
							confirmAction={confirmActionKey}
							confirmLabel="确认撤销"
							icon={faUserSlash}
							isDisabled={isMutating && !isRevokingCurrentRow}
							isLoading={isRevokingCurrentRow}
							openAction={confirmAction}
							size="sm"
							onOpenChange={onOpenChange}
							onConfirm={() => {
								onRevoke(grant.client.id, grant.user.id);
							}}
						>
							撤销
						</AdminConfirmButton>
					</AdminTableActionGroup>
				</AdminTableCell>
			</AdminTableRow>
		);
	}
);

export default function AdminOAuthGrantsClient({
	initialData,
}: IAdminOAuthGrantsClientProps) {
	const pathname = usePathname();
	const router = useRouter();
	const requestIdRef = useRef(0);
	const pageRef = useRef(initialData.grants?.page ?? 1);
	const isServerInitialRef = useRef(initialData.grants !== null);
	const [admin, setAdmin] = useState<IAdminMeData | null>(initialData.admin);
	const [grants, setGrants] = useState<IAdminOAuthGrantListData | null>(
		initialData.grants
	);
	const [isAuthLoading, setIsAuthLoading] = useState(
		initialData.isAuthLoading
	);
	const [isLoading, setIsLoading] = useState(false);
	const [message, setMessage] = useState<string | null>(initialData.message);
	const [page, setPage] = useState(initialData.grants?.page ?? 1);
	const [pageInput, setPageInput] = useState(
		createAdminPageInputValue(initialData.grants?.page ?? 1)
	);
	const [queryInput, setQueryInput] = useState(initialData.query);
	const [clientIdInput, setClientIdInput] = useState(initialData.clientId);
	const [userIdInput, setUserIdInput] = useState(initialData.userId);
	const [clientStatus, setClientStatus] = useState<TClientStatusFilter>(
		initialData.clientStatus
	);
	const [userStatus, setUserStatus] = useState<TUserStatusFilter>(
		initialData.userStatus
	);
	const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());
	const [confirmAction, setConfirmAction] = useState<TConfirmAction>(null);
	const [revokingKey, setRevokingKey] = useState<string | null>(null);
	const [isRevokingSelected, setIsRevokingSelected] = useState(false);
	const isMutatingGrant = revokingKey !== null || isRevokingSelected;
	const clientIdFilter = clientIdInput.trim();
	const userIdFilter = userIdInput.trim();

	const createListOptions = useCallback(
		(nextPage = page) => ({
			page: nextPage,
			pageSize: grants?.page_size ?? 20,
			...(clientIdFilter === '' ? {} : { clientId: clientIdFilter }),
			...(clientStatus === '' ? {} : { clientStatus }),
			...(queryInput.trim() === '' ? {} : { query: queryInput.trim() }),
			...(userIdFilter === '' ? {} : { userId: userIdFilter }),
			...(userStatus === '' ? {} : { userStatus }),
		}),
		[
			clientIdFilter,
			clientStatus,
			grants?.page_size,
			page,
			queryInput,
			userIdFilter,
			userStatus,
		]
	);

	const handleErrorResult = useCallback(
		(result: Extract<TAdminApiResult, { status: 'error' }>) => {
			if (isAdminSessionInvalidResult(result)) {
				clearAdminSession();
				setAdmin(null);
				setGrants(null);
			}

			setMessage(result.displayMessage);
		},
		[]
	);

	const refreshGrants = useCallback(
		(nextPage = page) => {
			requestIdRef.current += 1;
			const requestId = requestIdRef.current;
			setIsLoading(true);
			setMessage(null);

			void listAdminOAuthGrants(createListOptions(nextPage))
				.then((result) => {
					if (requestIdRef.current !== requestId) {
						return;
					}
					if (result.status === 'error') {
						handleErrorResult(result);
						return;
					}

					setGrants(result.data);
					setPage(result.data.page);
					setSelectedKeys(new Set());
				})
				.catch((error: unknown) => {
					if (requestIdRef.current !== requestId) {
						return;
					}
					setMessage(
						Error.isError(error)
							? error.message
							: ADMIN_OAUTH_MESSAGE_MAP.grantReadFailed
					);
				})
				.finally(() => {
					if (requestIdRef.current === requestId) {
						setIsLoading(false);
					}
				});
		},
		[createListOptions, handleErrorResult, page]
	);
	const refreshGrantsRef = useRef(refreshGrants);
	refreshGrantsRef.current = refreshGrants;

	const refreshCurrentGrants = useCallback(() => {
		refreshGrantsRef.current(pageRef.current);
	}, []);

	const checkAdmin = useCallback(() => {
		requestIdRef.current += 1;
		const requestId = requestIdRef.current;
		setIsAuthLoading(true);
		setMessage(null);

		void fetchAdminMe()
			.then((result) => {
				if (requestIdRef.current !== requestId) {
					return;
				}
				if (result.status === 'error') {
					handleErrorResult(result);
					return;
				}

				setAdmin(result.data);
			})
			.catch((error: unknown) => {
				if (requestIdRef.current !== requestId) {
					return;
				}
				setMessage(
					Error.isError(error)
						? error.message
						: ADMIN_MESSAGE_MAP.adminStateReadFailed
				);
			})
			.finally(() => {
				if (requestIdRef.current === requestId) {
					setIsAuthLoading(false);
				}
			});
	}, [handleErrorResult]);

	useEffect(
		() => () => {
			requestIdRef.current += 1;
		},
		[]
	);

	useEffect(() => {
		if (initialData.admin !== null) {
			setIsAuthLoading(false);
			return;
		}

		checkAdmin();
	}, [checkAdmin, initialData.admin]);

	useEffect(() => {
		let timeoutId: ReturnType<typeof setTimeout> | null = null;

		if (admin !== null) {
			if (isServerInitialRef.current) {
				isServerInitialRef.current = false;
			} else {
				timeoutId = setTimeout(() => {
					refreshGrants(page);
				}, ADMIN_LIST_DEBOUNCE_MS);
			}
		}

		return () => {
			if (timeoutId !== null) {
				clearTimeout(timeoutId);
			}
		};
	}, [admin, page, refreshGrants]);

	useEffect(() => {
		pageRef.current = page;
		setPageInput(createAdminPageInputValue(page));
	}, [page]);

	useEffect(() => {
		if (pathname !== '/admin/oauth/grants') {
			return;
		}

		const nextHref = createAdminHref('/admin/oauth/grants', {
			clientId: clientIdInput,
			clientStatus,
			page,
			query: queryInput,
			userId: userIdInput,
			userStatus,
		});
		const currentHref = `${location.pathname}${location.search}`;

		if (currentHref === nextHref) {
			return;
		}

		const timeoutId = setTimeout(() => {
			router.replace(nextHref, { scroll: false });
		}, ADMIN_LIST_DEBOUNCE_MS);

		return () => {
			clearTimeout(timeoutId);
		};
	}, [
		clientIdInput,
		clientStatus,
		page,
		pathname,
		queryInput,
		router,
		userIdInput,
		userStatus,
	]);

	const handleRefresh = useCallback(() => {
		trackEvent(trackEvent.category.click, 'admin.oauth.grant.refresh');
		refreshCurrentGrants();
	}, [refreshCurrentGrants]);

	const handleRevokeGrant = useCallback(
		(clientId: string, userId: string) => {
			if (revokingKey !== null || isRevokingSelected) {
				return;
			}

			const csrfToken = admin?.csrf_token;
			if (csrfToken === undefined) {
				setMessage(ADMIN_MESSAGE_MAP.adminSessionExpired);
				return;
			}

			const key = createGrantSelectionKey(clientId, userId);
			trackEvent(
				trackEvent.category.click,
				'admin.oauth.grant.revokeGrant',
				key
			);
			setRevokingKey(key);
			setConfirmAction(null);
			setMessage(null);
			void revokeAdminOAuthGrant(
				clientId,
				userId,
				csrfToken,
				'admin-global-grants-page'
			)
				.then((result) => {
					if (result.status === 'error') {
						handleErrorResult(result);
						return;
					}

					setMessage(ADMIN_MESSAGE_MAP.oauthGrantRevoked);
					refreshCurrentGrants();
				})
				.catch((error: unknown) => {
					setMessage(
						Error.isError(error)
							? error.message
							: ADMIN_MESSAGE_MAP.oauthGrantRevokeFailed
					);
				})
				.finally(() => {
					setRevokingKey(null);
				});
		},
		[
			admin?.csrf_token,
			handleErrorResult,
			isRevokingSelected,
			refreshCurrentGrants,
			revokingKey,
		]
	);

	const handleRevokeSelected = useCallback(() => {
		if (revokingKey !== null || isRevokingSelected) {
			return;
		}

		const csrfToken = admin?.csrf_token;
		if (csrfToken === undefined) {
			setMessage(ADMIN_MESSAGE_MAP.adminSessionExpired);
			return;
		}
		const keys = [...selectedKeys];
		if (keys.length === 0) {
			return;
		}
		trackEvent(
			trackEvent.category.click,
			'admin.oauth.grant.revokeSelectedGrants',
			String(keys.length)
		);

		setIsRevokingSelected(true);
		setConfirmAction(null);
		setMessage(null);
		void (async () => {
			const results: Array<
				PromiseSettledResult<
					TAdminApiResult<IAdminOAuthGrantMutationData>
				>
			> = [];
			for (const key of keys) {
				const grantKey = parseGrantSelectionKey(key);
				if (grantKey === null) {
					results.push({
						reason: new Error('invalid-grant-selection'),
						status: 'rejected',
					});
					continue;
				}

				try {
					results.push({
						status: 'fulfilled',
						value: await revokeAdminOAuthGrant(
							grantKey.clientId,
							grantKey.userId,
							csrfToken,
							'admin-global-grants-selected'
						),
					});
				} catch (error) {
					results.push({ reason: error, status: 'rejected' });
				}
			}

			return results;
		})()
			.then((results) => {
				const summary = summarizeGrantRevocationBatch(keys, results);
				setSelectedKeys(new Set(summary.failedKeys));
				if (summary.successfulKeys.length > 0) {
					refreshCurrentGrants();
				}
				if (summary.failedKeys.length === 0) {
					setMessage(
						createAdminOAuthGrantBatchResultMessage({
							failedCount: 0,
							failureMessage: null,
							successfulCount: summary.successfulKeys.length,
						})
					);
					return;
				}
				if (
					summary.firstApiError !== null &&
					isAdminSessionInvalidResult(summary.firstApiError)
				) {
					handleErrorResult(summary.firstApiError);
					return;
				}
				setMessage(
					createAdminOAuthGrantBatchResultMessage({
						failedCount: summary.failedKeys.length,
						failureMessage: summary.firstFailureMessage,
						successfulCount: summary.successfulKeys.length,
					})
				);
			})
			.finally(() => {
				setIsRevokingSelected(false);
			});
	}, [
		admin?.csrf_token,
		handleErrorResult,
		isRevokingSelected,
		refreshCurrentGrants,
		revokingKey,
		selectedKeys,
	]);

	const handleQueryInputChange = useCallback((value: string) => {
		setPage(1);
		setQueryInput(value);
	}, []);

	const handleClientIdInputChange = useCallback((value: string) => {
		setPage(1);
		setClientIdInput(value);
	}, []);

	const handleUserIdInputChange = useCallback((value: string) => {
		setPage(1);
		setUserIdInput(value);
	}, []);

	const handleSelectChange = useCallback(
		(key: string, isSelected: boolean) => {
			setSelectedKeys((currentKeys) => {
				const nextKeys = new Set(currentKeys);
				if (isSelected) {
					nextKeys.add(key);
				} else {
					nextKeys.delete(key);
				}

				return nextKeys;
			});
		},
		[]
	);

	const handleClientStatusAction = useCallback(
		(value: TClientStatusFilter) => {
			trackEvent(
				trackEvent.category.click,
				'admin.oauth.grant.filterClientStatus',
				value
			);
			setPage(1);
			setClientStatus(value);
		},
		[]
	);

	const handleUserStatusAction = useCallback((value: TUserStatusFilter) => {
		trackEvent(
			trackEvent.category.click,
			'admin.oauth.grant.filterUserStatus',
			value
		);
		setPage(1);
		setUserStatus(value);
	}, []);

	const handlePreviousPage = useCallback(() => {
		setPage((currentPage) => Math.max(1, currentPage - 1));
	}, []);

	const handleNextPage = useCallback(() => {
		setPage((currentPage) =>
			Math.min(
				Math.max(1, grants?.total_pages ?? currentPage + 1),
				currentPage + 1
			)
		);
	}, [grants?.total_pages]);

	const handlePageInputChange = useCallback((value: string) => {
		if (pageInputRegexp.test(value)) {
			setPageInput(value);
		}
	}, []);

	const handlePageJumpSubmit = useCallback(
		(event: SyntheticEvent<HTMLFormElement>) => {
			event.preventDefault();
			setPage(parseAdminPageInput(pageInput, grants?.total_pages ?? 1));
		},
		[grants?.total_pages, pageInput]
	);

	const rows = useMemo(
		() =>
			grants?.grants.map((grant) => {
				const key = createGrantSelectionKey(
					grant.client.id,
					grant.user.id
				);

				return (
					<AdminOAuthGrantRow
						key={key}
						confirmAction={confirmAction}
						grant={grant}
						initialNowTimestamp={initialData.renderedAt}
						isMutating={isMutatingGrant}
						isSelected={selectedKeys.has(key)}
						revokingKey={revokingKey}
						onOpenChange={setConfirmAction}
						onRevoke={handleRevokeGrant}
						onSelectChange={handleSelectChange}
					/>
				);
			}) ?? [],
		[
			confirmAction,
			grants?.grants,
			handleRevokeGrant,
			handleSelectChange,
			initialData.renderedAt,
			isMutatingGrant,
			revokingKey,
			selectedKeys,
		]
	);

	if (isAuthLoading) {
		return (
			<AdminLoadingState
				icon={faShieldHalved}
				label={ADMIN_STATUS_LABEL_MAP.sessionReading}
				subtitle={ADMIN_MESSAGE_MAP.adminSessionChecking}
				title="OAuth授权关系"
			/>
		);
	}

	if (admin === null) {
		return (
			<AdminAuthRequiredState
				icon={faShieldHalved}
				message={message ?? ADMIN_MESSAGE_MAP.adminSignInRequired}
				title="OAuth授权关系"
			/>
		);
	}

	const selectedCount = selectedKeys.size;

	return (
		<AdminShell admin={admin} isNavigationVisible>
			<AdminHeader icon={faListCheck} title="OAuth授权关系" />

			<AdminMetricPanel className="sm:grid-cols-2 xl:grid-cols-4">
				<AdminMetric
					label="当前页授权"
					value={
						grants === null
							? ADMIN_STATUS_LABEL_MAP.reading
							: grants.grants.length
					}
				/>
				<AdminMetric
					label="筛选总数"
					value={
						grants === null
							? ADMIN_STATUS_LABEL_MAP.reading
							: grants.total_count
					}
				/>
				<AdminMetric
					label="页码"
					value={
						grants === null
							? ADMIN_STATUS_LABEL_MAP.reading
							: grants.page
					}
				/>
				<AdminMetric label="已选择" value={selectedCount} />
			</AdminMetricPanel>

			<AdminFilterPanel icon={faMagnifyingGlass}>
				<AdminSearchInput
					ariaLabel="搜索授权关系"
					icon={faMagnifyingGlass}
					placeholder="客户端ID、客户端名称、用户ID、用户名、昵称"
					trackingEventId="admin.oauth.grant.search"
					value={queryInput}
					onValueChange={handleQueryInputChange}
				/>
				<AdminAdvancedFilterPopover
					activeCount={
						[clientIdFilter, userIdFilter].filter(Boolean).length
					}
					trackingEventId="admin.oauth.grant.openAdvancedFilters"
					reference={
						<AdminFilterReferencePanel
							groups={grantFilterReferenceGroups}
						/>
					}
				>
					<AdminInput
						aria-label="精确客户端ID"
						className="w-full"
						classNames={adminAdvancedFilterInputClassNames}
						placeholder="客户端ID"
						value={clientIdInput}
						onValueChange={handleClientIdInputChange}
					/>
					<AdminInput
						aria-label="精确用户ID"
						className="w-full"
						classNames={adminAdvancedFilterInputClassNames}
						placeholder="用户ID"
						value={userIdInput}
						onValueChange={handleUserIdInputChange}
					/>
				</AdminAdvancedFilterPopover>
				<AdminDropdownFilter
					ariaLabel="筛选客户端状态"
					options={ADMIN_OAUTH_GRANT_CLIENT_STATUS_FILTER_OPTIONS}
					value={clientStatus}
					onAction={handleClientStatusAction}
				/>
				<AdminDropdownFilter
					ariaLabel="筛选用户状态"
					options={ADMIN_OAUTH_GRANT_USER_STATUS_FILTER_OPTIONS}
					value={userStatus}
					onAction={handleUserStatusAction}
				/>
				<AdminFilterActionButton
					isLoading={isLoading}
					onPress={handleRefresh}
				>
					刷新
				</AdminFilterActionButton>
			</AdminFilterPanel>

			{message !== null && <AdminMessage message={message} />}

			<AdminActionBar
				actions={
					<AdminConfirmButton
						color="danger"
						confirmAction="revoke-selected"
						confirmLabel="确认撤销所选"
						icon={faUserSlash}
						isDisabled={selectedCount === 0 || isMutatingGrant}
						isLoading={isRevokingSelected}
						openAction={confirmAction}
						onOpenChange={setConfirmAction}
						onConfirm={handleRevokeSelected}
					>
						撤销所选
					</AdminConfirmButton>
				}
			>
				批量撤销会删除授权关系、撤销令牌并触发Back-Channel Logout
			</AdminActionBar>

			{grants === null ? (
				<AdminEmptyState isLoading icon={faClock}>
					{ADMIN_OAUTH_MESSAGE_MAP.grantListReading}
				</AdminEmptyState>
			) : grants.grants.length === 0 ? (
				<AdminEmptyState icon={faListCheck}>
					暂无授权关系
				</AdminEmptyState>
			) : (
				<AdminTable>
					<AdminTableHeader>
						<AdminTableHeaderRow>
							<AdminTableHeadCell>选择</AdminTableHeadCell>
							<AdminTableHeadCell>客户端</AdminTableHeadCell>
							<AdminTableHeadCell>客户端状态</AdminTableHeadCell>
							<AdminTableHeadCell>用户</AdminTableHeadCell>
							<AdminTableHeadCell>用户状态</AdminTableHeadCell>
							<AdminTableHeadCell>授权时间</AdminTableHeadCell>
							<AdminTableHeadCell>最近刷新</AdminTableHeadCell>
							<AdminTableHeadCell className="text-right">
								操作
							</AdminTableHeadCell>
						</AdminTableHeaderRow>
					</AdminTableHeader>
					<tbody>{rows}</tbody>
				</AdminTable>
			)}

			<AdminPagination
				currentPage={grants?.page ?? page}
				isLoading={isLoading}
				pageInput={pageInput}
				pageSize={grants?.page_size}
				totalCount={grants?.total_count}
				totalLabel="条授权"
				totalPages={Math.max(1, grants?.total_pages ?? page)}
				trackingEventIds={{
					jump: 'admin.oauth.grant.pageJump',
					next: 'admin.oauth.grant.pageNext',
					previous: 'admin.oauth.grant.pagePrevious',
				}}
				onNextPage={handleNextPage}
				onPageInputChange={handlePageInputChange}
				onPageJumpSubmit={handlePageJumpSubmit}
				onPreviousPage={handlePreviousPage}
			/>
		</AdminShell>
	);
}
