'use client';

import { faMagnifyingGlass } from '@fortawesome/free-solid-svg-icons';
import { memo } from 'react';

import { type TUserStatus } from '@/domain/account/contracts';

import type { TAdminEmailVerificationStatus } from '@/features/account/contracts';
import {
	AdminDropdownFilter,
	AdminFilterActionButton,
	AdminSearchInput,
} from '@/features/admin/client/components/filters';
import { AdminFilterPanel } from '@/features/admin/client/components/panels';
import {
	ADMIN_EMAIL_VERIFICATION_STATUS_LABEL_MAP,
	getAdminStatusLabel,
} from '@/features/admin/client/components/statusBadges';
import { ADMIN_USER_STATUS_FILTER_OPTIONS } from '@/features/admin/copy';

const EMAIL_VERIFICATION_STATUS_OPTIONS = [
	{ label: '全部邮箱状态', value: 'all' },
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

export function getFilterStatusLabel(status: TUserStatus | '') {
	return status === '' ? '全部状态' : getAdminStatusLabel(status);
}

export function getStatusFilterKey(status: TUserStatus | '') {
	return status === '' ? 'all' : status;
}

export function getEmailVerificationStatusFilterKey(
	status: TAdminEmailVerificationStatus | ''
) {
	return status === '' ? 'all' : status;
}

interface IAdminUserFilterPanelProps {
	isUsersLoading: boolean;
	emailVerificationStatusFilterKey: string;
	onEmailVerificationStatusAction: (
		value: TAdminEmailVerificationStatus | ''
	) => void;
	onQueryInputChange: (value: string) => void;
	onRefresh: () => void;
	onStatusAction: (value: TUserStatus | '') => void;
	queryInput: string;
	statusFilterKey: string;
}

export const AdminUserFilterPanel = memo<IAdminUserFilterPanelProps>(
	function AdminUserFilterPanel({
		emailVerificationStatusFilterKey,
		isUsersLoading,
		onEmailVerificationStatusAction,
		onQueryInputChange,
		onRefresh,
		onStatusAction,
		queryInput,
		statusFilterKey,
	}) {
		return (
			<AdminFilterPanel icon={faMagnifyingGlass}>
				<AdminSearchInput
					ariaLabel="搜索用户名、昵称、邮箱或用户ID"
					icon={faMagnifyingGlass}
					placeholder="搜索用户名、昵称、邮箱或用户ID"
					trackingEventId="admin.user.search"
					value={queryInput}
					onValueChange={onQueryInputChange}
				/>
				<AdminDropdownFilter
					ariaLabel="筛选用户状态"
					options={ADMIN_USER_STATUS_FILTER_OPTIONS}
					value={statusFilterKey}
					onAction={(value) => {
						onStatusAction(
							value === 'all' ? '' : (value as TUserStatus)
						);
					}}
				/>
				<AdminDropdownFilter
					ariaLabel="筛选邮箱验证状态"
					options={EMAIL_VERIFICATION_STATUS_OPTIONS}
					value={emailVerificationStatusFilterKey}
					onAction={(value) => {
						onEmailVerificationStatusAction(
							value === 'all'
								? ''
								: (value as TAdminEmailVerificationStatus)
						);
					}}
				/>
				<AdminFilterActionButton
					isLoading={isUsersLoading}
					onPress={onRefresh}
				>
					刷新
				</AdminFilterActionButton>
			</AdminFilterPanel>
		);
	}
);
