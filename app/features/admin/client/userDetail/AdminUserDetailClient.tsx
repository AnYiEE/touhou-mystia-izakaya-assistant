'use client';

import {
	faClipboardList,
	faClock,
	faRotate,
	faShieldHalved,
	faUser,
} from '@fortawesome/free-solid-svg-icons';

import Button from '@/design/ui/components/button';

import {
	AdminAuthRequiredState,
	AdminEmptyState,
	AdminLoadingState,
	AdminMessage,
} from '@/features/admin/client/components/feedback';
import { AdminPanel } from '@/features/admin/client/components/panels';
import {
	AdminHeader,
	AdminHeaderActionButton,
	AdminHeaderActionLink,
	AdminShell,
} from '@/features/admin/client/components/shell';
import { AdminStatusBadge } from '@/features/admin/client/components/statusBadges';
import { createAdminUserDisplayName } from '@/features/admin/client/components/userPresentation';
import type { IAdminUserDetailInitialData } from '@/features/admin/contracts';
import {
	ADMIN_MESSAGE_MAP,
	ADMIN_STATUS_LABEL_MAP,
} from '@/features/admin/copy';
import { trackEvent } from '@/features/analytics/client/trackEvent';

import { EmailVerificationPanel } from './EmailVerificationPanel';
import { OAuthGrantLogoutNotice, OAuthGrantsPanel } from './OAuthGrantsPanel';
import { PasskeysPanel } from './PasskeysPanel';
import { SyncNamespacesPanel } from './SyncNamespacesPanel';
import { UserAccountActions } from './UserAccountActions';
import { UserIdentityMetrics, UserOverviewMetrics } from './UserMetrics';
import { useAdminUserDetailController } from './useAdminUserDetailController';

interface IAdminUserDetailClientProps {
	initialData: IAdminUserDetailInitialData;
}

export default function AdminUserDetailClient({
	initialData,
}: IAdminUserDetailClientProps) {
	const {
		admin,
		adminListHref,
		adminListLabel,
		confirmAction,
		detail,
		emailVerificationLocale,
		handleClearUserData,
		handleDeleteUserSessions,
		handleDisableUser,
		handleEmailVerificationBypassChange,
		handleEmailVerificationResend,
		handleEmailVerificationRevoke,
		handleEmailVerificationValidate,
		handleEnableUser,
		handleNextOAuthGrantPage,
		handleOAuthGrantPageInputChange,
		handleOAuthGrantPageJumpSubmit,
		handleOAuthGrantQueryChange,
		handlePreviousOAuthGrantPage,
		handleRefreshDetail,
		handleResetPassword,
		handleRestoreUser,
		handleRevokeAllOAuthGrants,
		handleRevokeOAuthGrant,
		id,
		isAuthLoading,
		isLoading,
		isOAuthGrantLoading,
		isRevokingAllOAuthGrants,
		message,
		oauthGrantPage,
		oauthGrantPageInput,
		oauthGrantPageSize,
		oauthGrantQuery,
		oauthGrantTotalCount,
		oauthGrantTotalPages,
		oauthGrants,
		password,
		revokingOAuthClientId,
		setConfirmAction,
		setEmailVerificationLocale,
		setPassword,
	} = useAdminUserDetailController(initialData);
	const emailVerification = detail?.email_verification;
	const userDetailBackLink = {
		href: adminListHref,
		label: adminListLabel === '邮箱验证' ? '返回邮箱验证' : '返回用户列表',
	};

	if (isAuthLoading) {
		return (
			<AdminLoadingState
				icon={faShieldHalved}
				label="校验后台访问权限"
				subtitle={ADMIN_MESSAGE_MAP.adminSessionReading}
				title="用户详情"
			/>
		);
	}

	if (admin === null) {
		return (
			<AdminAuthRequiredState
				backHref={adminListHref}
				backLabel="返回管理后台"
				icon={faShieldHalved}
				message={message ?? ADMIN_MESSAGE_MAP.adminSignInRequired}
				title="用户详情"
			/>
		);
	}

	if (detail === null) {
		return (
			<AdminShell admin={admin} isNavigationVisible>
				<AdminHeader
					actions={
						<AdminHeaderActionButton
							className="min-w-24"
							icon={faRotate}
							isLoading={isLoading}
							onPress={handleRefreshDetail}
						>
							刷新
						</AdminHeaderActionButton>
					}
					backLink={userDetailBackLink}
					breadcrumbs={[
						{ href: adminListHref, label: adminListLabel },
						{ label: '用户详情' },
					]}
					icon={faUser}
					subtitle={ADMIN_MESSAGE_MAP.userDetailReading}
					title="用户详情"
				/>
				{message !== null && <AdminMessage message={message} />}
				<AdminEmptyState icon={faClock} isLoading>
					{ADMIN_MESSAGE_MAP.userDetailWaiting}
				</AdminEmptyState>
			</AdminShell>
		);
	}

	if (detail.user.id !== id) {
		return (
			<AdminShell admin={admin} isNavigationVisible>
				<AdminHeader
					backLink={userDetailBackLink}
					breadcrumbs={[
						{ href: adminListHref, label: adminListLabel },
						{ label: '用户详情' },
					]}
					icon={faUser}
					subtitle={ADMIN_MESSAGE_MAP.userDetailTargetSwitching}
					title="用户详情"
				/>
				<AdminPanel className="flex items-center gap-3 text-small text-foreground-500">
					<Button isLoading={isLoading} variant="flat">
						{ADMIN_STATUS_LABEL_MAP.loading}
					</Button>
					<span>{ADMIN_MESSAGE_MAP.userDetailTargetSyncing}</span>
				</AdminPanel>
			</AdminShell>
		);
	}

	const {
		has_password: hasPassword,
		namespaces,
		passkeys,
		session_count: sessionCount,
		user,
	} = detail;
	const {
		created_at: createdAt,
		id: userId,
		last_login_at: lastLoginAt,
		state_epoch: stateEpoch,
		status: userStatus,
	} = user;
	const userDisplayName = createAdminUserDisplayName(user);
	const initialNowTimestamp = initialData.renderedAt;
	const userAuditHref = `/admin/audit?scope=account&target_type=user&target_id=${encodeURIComponent(userId)}`;

	return (
		<AdminShell admin={admin} isNavigationVisible>
			<AdminHeader
				actions={
					<>
						<AdminHeaderActionLink
							href={`/admin/access/users/${encodeURIComponent(userId)}`}
							icon={faShieldHalved}
						>
							访问配置
						</AdminHeaderActionLink>
						<AdminHeaderActionLink
							href={userAuditHref}
							icon={faClipboardList}
							onPress={() => {
								trackEvent(
									trackEvent.category.click,
									'admin.audit.openUserAudit',
									userId
								);
							}}
						>
							审计日志
						</AdminHeaderActionLink>
						<AdminHeaderActionButton
							className="min-w-24"
							icon={faRotate}
							isLoading={isLoading}
							onPress={handleRefreshDetail}
						>
							刷新
						</AdminHeaderActionButton>
					</>
				}
				backLink={userDetailBackLink}
				breadcrumbs={[
					{ href: adminListHref, label: adminListLabel },
					{ label: userDisplayName },
				]}
				icon={faUser}
				status={<AdminStatusBadge status={userStatus} />}
				title={userDisplayName}
			/>

			<UserOverviewMetrics
				hasPassword={hasPassword}
				initialNowTimestamp={initialNowTimestamp}
				namespaces={namespaces}
				passkeys={passkeys}
				sessionCount={sessionCount}
				stateEpoch={stateEpoch}
			/>

			<UserAccountActions
				confirmAction={confirmAction}
				isLoading={isLoading}
				password={password}
				userStatus={userStatus}
				onClearUserData={handleClearUserData}
				onConfirmActionChange={setConfirmAction}
				onDeleteUserSessions={handleDeleteUserSessions}
				onDisableUser={handleDisableUser}
				onEnableUser={handleEnableUser}
				onPasswordChange={setPassword}
				onResetPassword={handleResetPassword}
				onRestoreUser={handleRestoreUser}
			/>

			{message !== null && <AdminMessage message={message} />}
			<OAuthGrantLogoutNotice
				oauthGrantTotalCount={oauthGrantTotalCount}
				userStatus={userStatus}
			/>

			<UserIdentityMetrics
				createdAt={createdAt}
				initialNowTimestamp={initialNowTimestamp}
				lastLoginAt={lastLoginAt}
				userId={userId}
			/>

			{emailVerification !== undefined && (
				<EmailVerificationPanel
					confirmAction={confirmAction}
					data={emailVerification}
					isLoading={isLoading}
					locale={emailVerificationLocale}
					onBypassChange={handleEmailVerificationBypassChange}
					onConfirmActionChange={setConfirmAction}
					onLocaleChange={setEmailVerificationLocale}
					onResend={handleEmailVerificationResend}
					onRevokeVerification={handleEmailVerificationRevoke}
					onValidatePending={handleEmailVerificationValidate}
				/>
			)}

			<SyncNamespacesPanel
				initialNowTimestamp={initialNowTimestamp}
				namespaces={namespaces}
			/>

			<PasskeysPanel
				initialNowTimestamp={initialNowTimestamp}
				passkeys={passkeys}
			/>

			<OAuthGrantsPanel
				confirmAction={confirmAction}
				initialNowTimestamp={initialNowTimestamp}
				isRevokingAllOAuthGrants={isRevokingAllOAuthGrants}
				isOAuthGrantLoading={isOAuthGrantLoading}
				revokingOAuthClientId={revokingOAuthClientId}
				oauthGrantPage={oauthGrantPage}
				oauthGrantPageInput={oauthGrantPageInput}
				oauthGrantPageSize={oauthGrantPageSize}
				oauthGrantQuery={oauthGrantQuery}
				oauthGrants={oauthGrants}
				oauthGrantTotalCount={oauthGrantTotalCount}
				oauthGrantTotalPages={oauthGrantTotalPages}
				onConfirmActionChange={setConfirmAction}
				onNextPage={handleNextOAuthGrantPage}
				onPageInputChange={handleOAuthGrantPageInputChange}
				onPageJumpSubmit={handleOAuthGrantPageJumpSubmit}
				onPreviousPage={handlePreviousOAuthGrantPage}
				onQueryChange={handleOAuthGrantQueryChange}
				onRevokeAll={handleRevokeAllOAuthGrants}
				onRevokeOne={handleRevokeOAuthGrant}
			/>
		</AdminShell>
	);
}
