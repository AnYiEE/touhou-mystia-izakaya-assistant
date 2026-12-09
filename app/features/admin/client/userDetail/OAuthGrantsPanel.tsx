'use client';

import {
	faSearch,
	faServer,
	faUserSlash,
} from '@fortawesome/free-solid-svg-icons';
import { type SyntheticEvent } from 'react';

import TimeAgo from '@/design/ui/components/timeAgo';

import type {
	IAdminOAuthUserClientGrant,
	IAdminUserDetailData,
} from '@/features/account/contracts';
import { AdminOAuthClientStatusBadge } from '@/features/account/oauth/admin/client/components/statusBadges';
import { AdminConfirmButton } from '@/features/admin/client/components/confirmation';
import {
	AdminEmptyState,
	AdminMessage,
} from '@/features/admin/client/components/feedback';
import { AdminSearchInput } from '@/features/admin/client/components/filters';
import { AdminPagination } from '@/features/admin/client/components/pagination';
import {
	AdminPanel,
	AdminPanelToolbar,
} from '@/features/admin/client/components/panels';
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
import {
	ADMIN_MESSAGE_MAP,
	ADMIN_STATUS_LABEL_MAP,
} from '@/features/admin/copy';

import type { TAdminUserDetailConfirmAction } from './contracts';

interface IOAuthGrantLogoutNoticeProps {
	oauthGrantTotalCount: number | undefined;
	userStatus: IAdminUserDetailData['user']['status'];
}

export function OAuthGrantLogoutNotice({
	oauthGrantTotalCount,
	userStatus,
}: IOAuthGrantLogoutNoticeProps) {
	const oauthLogoutNotice =
		userStatus === 'disabled' && (oauthGrantTotalCount ?? 0) > 0
			? ADMIN_MESSAGE_MAP.oauthGrantUserDisabledLogoutNotice
			: null;

	return (
		oauthLogoutNotice !== null && (
			<AdminMessage message={oauthLogoutNotice} />
		)
	);
}

interface IOAuthGrantsPanelProps {
	confirmAction: TAdminUserDetailConfirmAction;
	initialNowTimestamp: number;
	isOAuthGrantLoading: boolean;
	isRevokingAllOAuthGrants: boolean;
	oauthGrantPage: number;
	oauthGrantPageInput: string;
	oauthGrantPageSize: number | undefined;
	oauthGrantQuery: string;
	oauthGrants: IAdminOAuthUserClientGrant[];
	oauthGrantTotalCount: number | undefined;
	oauthGrantTotalPages: number;
	onConfirmActionChange: (action: TAdminUserDetailConfirmAction) => void;
	onNextPage: () => void;
	onPageInputChange: (value: string) => void;
	onPageJumpSubmit: (event: SyntheticEvent<HTMLFormElement>) => void;
	onPreviousPage: () => void;
	onQueryChange: (value: string) => void;
	onRevokeAll: () => void;
	onRevokeOne: (clientId: string) => void;
	revokingOAuthClientId: string | null;
}

export function OAuthGrantsPanel({
	confirmAction,
	initialNowTimestamp,
	isOAuthGrantLoading,
	isRevokingAllOAuthGrants,
	oauthGrantPage,
	oauthGrantPageInput,
	oauthGrantPageSize,
	oauthGrantQuery,
	oauthGrantTotalCount,
	oauthGrantTotalPages,
	oauthGrants,
	onConfirmActionChange: setConfirmAction,
	onNextPage: handleNextOAuthGrantPage,
	onPageInputChange: handleOAuthGrantPageInputChange,
	onPageJumpSubmit: handleOAuthGrantPageJumpSubmit,
	onPreviousPage: handlePreviousOAuthGrantPage,
	onQueryChange: handleOAuthGrantQueryChange,
	onRevokeAll: handleRevokeAllOAuthGrants,
	onRevokeOne: handleRevokeOAuthGrant,
	revokingOAuthClientId,
}: IOAuthGrantsPanelProps) {
	const canRevokeAllOAuthGrants =
		!isRevokingAllOAuthGrants &&
		revokingOAuthClientId === null &&
		(oauthGrantTotalCount === undefined
			? oauthGrants.length > 0
			: oauthGrantTotalCount > 0);
	const shouldShowOAuthGrantPanel =
		isOAuthGrantLoading ||
		oauthGrantQuery.trim() !== '' ||
		oauthGrantTotalCount === undefined ||
		oauthGrantTotalCount > 0;
	const oauthGrantRows = oauthGrants.map((grant) => (
		<AdminTableRow key={grant.client.id}>
			<AdminTableCell>
				<AdminEntityCell
					href={`/admin/oauth/${encodeURIComponent(grant.client.id)}`}
					id={grant.client.id}
					title={grant.client.name}
				/>
			</AdminTableCell>
			<AdminTableCell isNowrap>
				<AdminOAuthClientStatusBadge
					disabledAt={grant.client.disabled_at}
				/>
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
			<AdminTableCell className="text-right">
				<AdminTableActionGroup>
					<AdminConfirmButton
						color="danger"
						confirmAction={`revoke-oauth:${grant.client.id}`}
						confirmLabel="确认撤销"
						icon={faUserSlash}
						isDisabled={
							isRevokingAllOAuthGrants ||
							revokingOAuthClientId !== null
						}
						isLoading={revokingOAuthClientId === grant.client.id}
						openAction={confirmAction}
						size="sm"
						onOpenChange={setConfirmAction}
						onConfirm={() => {
							handleRevokeOAuthGrant(grant.client.id);
						}}
					>
						撤销
					</AdminConfirmButton>
				</AdminTableActionGroup>
			</AdminTableCell>
		</AdminTableRow>
	));

	if (!shouldShowOAuthGrantPanel) {
		return null;
	}

	return (
		<AdminPanel>
			<AdminPanelToolbar
				icon={faServer}
				actions={
					<>
						<AdminSearchInput
							ariaLabel="搜索OAuth客户端"
							icon={faSearch}
							placeholder="客户端名称或客户端ID"
							trackingEventId="admin.user.action.searchGrantUser"
							value={oauthGrantQuery}
							onValueChange={handleOAuthGrantQueryChange}
						/>
						<AdminConfirmButton
							className="h-10 min-h-10 min-w-24"
							color="danger"
							confirmAction="revoke-all-oauth"
							confirmLabel="确认撤销"
							icon={faUserSlash}
							isDisabled={!canRevokeAllOAuthGrants}
							isLoading={isRevokingAllOAuthGrants}
							openAction={confirmAction}
							onOpenChange={setConfirmAction}
							onConfirm={handleRevokeAllOAuthGrants}
						>
							撤销全部授权
						</AdminConfirmButton>
					</>
				}
			>
				OAuth授权
			</AdminPanelToolbar>
			{oauthGrants.length === 0 ? (
				<AdminEmptyState icon={faServer}>
					{isOAuthGrantLoading
						? ADMIN_STATUS_LABEL_MAP.reading
						: ADMIN_MESSAGE_MAP.oauthGrantEmpty}
				</AdminEmptyState>
			) : (
				<AdminTable>
					<AdminTableHeader>
						<AdminTableHeaderRow>
							<AdminTableHeadCell>客户端</AdminTableHeadCell>
							<AdminTableHeadCell>状态</AdminTableHeadCell>
							<AdminTableHeadCell>授权时间</AdminTableHeadCell>
							<AdminTableHeadCell>最近刷新</AdminTableHeadCell>
							<AdminTableHeadCell className="text-right">
								操作
							</AdminTableHeadCell>
						</AdminTableHeaderRow>
					</AdminTableHeader>
					<tbody>{oauthGrantRows}</tbody>
				</AdminTable>
			)}
			<AdminPagination
				currentPage={oauthGrantPage}
				isLoading={isOAuthGrantLoading}
				pageInput={oauthGrantPageInput}
				totalLabel="个OAuth授权"
				totalPages={oauthGrantTotalPages}
				trackingEventIds={{
					jump: 'admin.user.action.grantPageJump',
					next: 'admin.user.action.grantPageNext',
					previous: 'admin.user.action.grantPagePrevious',
				}}
				{...(oauthGrantPageSize === undefined
					? {}
					: { pageSize: oauthGrantPageSize })}
				{...(oauthGrantTotalCount === undefined
					? {}
					: { totalCount: oauthGrantTotalCount })}
				onNextPage={handleNextOAuthGrantPage}
				onPageInputChange={handleOAuthGrantPageInputChange}
				onPageJumpSubmit={handleOAuthGrantPageJumpSubmit}
				onPreviousPage={handlePreviousOAuthGrantPage}
			/>
		</AdminPanel>
	);
}
