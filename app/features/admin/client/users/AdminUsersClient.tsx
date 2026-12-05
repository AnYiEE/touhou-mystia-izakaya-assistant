'use client';

import {
	faShieldHalved,
	faUser,
	faUsers,
} from '@fortawesome/free-solid-svg-icons';
import { useMemo } from 'react';

import {
	AdminErrorRetryState,
	AdminLoadingState,
	AdminMessage,
} from '@/features/admin/client/components/feedback';
import { AdminPagination } from '@/features/admin/client/components/pagination';
import {
	AdminPanel,
	AdminPanelTitle,
} from '@/features/admin/client/components/panels';
import {
	AdminHeader,
	AdminShell,
} from '@/features/admin/client/components/shell';
import type { IAdminPageInitialData } from '@/features/admin/contracts';
import {
	ADMIN_LOGIN_SUBTITLE,
	ADMIN_MESSAGE_MAP,
	ADMIN_STATUS_LABEL_MAP,
} from '@/features/admin/copy';

import { AdminLoginPanel } from './AdminLoginPanel';
import {
	AdminUserFilterPanel,
	getEmailVerificationStatusFilterKey,
	getFilterStatusLabel,
	getStatusFilterKey,
} from './AdminUserFilters';
import { AdminUserMetrics } from './AdminUserMetrics';
import { AdminUserListContent } from './AdminUserTable';
import { useAdminUsersController } from './useAdminUsersController';

export default function AdminUsersClient({
	initialData,
}: {
	initialData: IAdminPageInitialData;
}) {
	const {
		admin,
		adminAuthStatus,
		checkAdminAuth,
		emailVerificationStatus,
		handleEmailVerificationStatusAction,
		handleLogin,
		handleNextPage,
		handleOpenUserDetail,
		handlePageInputChange,
		handlePageJumpSubmit,
		handlePreviousPage,
		handleQueryInputChange,
		handleRefreshPress,
		handleStatusAction,
		isAdminActionLoading,
		isUsersLoading,
		message,
		page,
		pageInput,
		password,
		query,
		queryInput,
		setPassword,
		setUsername,
		status,
		trimmedUsername,
		username,
		users,
	} = useAdminUsersController(initialData);

	const listLocationState = useMemo(
		() => ({ emailVerificationStatus, page, query, status }),
		[emailVerificationStatus, page, query, status]
	);

	if (admin === null) {
		if (adminAuthStatus === 'checking') {
			return (
				<AdminLoadingState
					icon={faShieldHalved}
					label={ADMIN_STATUS_LABEL_MAP.sessionReading}
					subtitle={ADMIN_MESSAGE_MAP.adminSessionChecking}
					title="管理后台"
				/>
			);
		}

		if (adminAuthStatus === 'error') {
			return (
				<AdminErrorRetryState
					icon={faShieldHalved}
					message={message}
					subtitle={ADMIN_MESSAGE_MAP.adminSessionCheckFailed}
					title="管理后台"
					onRetry={checkAdminAuth}
				/>
			);
		}

		return (
			<AdminShell>
				<AdminHeader
					icon={faShieldHalved}
					subtitle={ADMIN_LOGIN_SUBTITLE}
					title={
						initialData.credentialLoginEnabled
							? '管理员登录'
							: '管理员入口'
					}
				/>
				{initialData.credentialLoginEnabled ? (
					<AdminLoginPanel
						isAdminActionLoading={isAdminActionLoading}
						message={message}
						password={password}
						trimmedUsername={trimmedUsername}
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

	const userCount = users?.users.length ?? 0;
	const pageSize = users?.page_size ?? 0;
	const totalCount = users?.total_count ?? null;
	const totalPages = users?.total_pages ?? null;
	const statusFilterKey = getStatusFilterKey(status);
	const statusFilterLabel = getFilterStatusLabel(status);
	const emailVerificationStatusFilterKey =
		getEmailVerificationStatusFilterKey(emailVerificationStatus);

	return (
		<AdminShell admin={admin} isNavigationVisible>
			<div className="flex min-w-0 flex-1 flex-col gap-5">
				<AdminHeader icon={faUsers} title="用户管理" />

				<AdminUserMetrics
					page={page}
					pageSize={pageSize}
					statusFilterLabel={statusFilterLabel}
					totalCount={totalCount}
					totalPages={totalPages}
					userCount={userCount}
					users={users}
				/>

				<AdminUserFilterPanel
					emailVerificationStatusFilterKey={
						emailVerificationStatusFilterKey
					}
					isUsersLoading={isUsersLoading}
					queryInput={queryInput}
					statusFilterKey={statusFilterKey}
					onEmailVerificationStatusAction={
						handleEmailVerificationStatusAction
					}
					onQueryInputChange={handleQueryInputChange}
					onRefresh={handleRefreshPress}
					onStatusAction={handleStatusAction}
				/>

				{message !== null && <AdminMessage message={message} />}

				<AdminUserListContent
					initialNowTimestamp={initialData.renderedAt}
					listLocationState={listLocationState}
					onOpenUserDetail={handleOpenUserDetail}
					users={users}
				/>

				<AdminPagination
					currentPage={users?.page ?? page}
					isLoading={isUsersLoading}
					pageInput={pageInput}
					pageSize={users?.page_size}
					totalCount={users?.total_count}
					totalLabel="个用户"
					totalPages={Math.max(1, users?.total_pages ?? page)}
					trackingEventIds={{
						jump: 'admin.user.pageJump',
						next: 'admin.user.pageNext',
						previous: 'admin.user.pagePrevious',
					}}
					onNextPage={handleNextPage}
					onPageInputChange={handlePageInputChange}
					onPageJumpSubmit={handlePageJumpSubmit}
					onPreviousPage={handlePreviousPage}
				/>
			</div>
		</AdminShell>
	);
}
