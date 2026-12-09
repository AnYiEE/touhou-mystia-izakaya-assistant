'use client';

import { memo } from 'react';

import { ADMIN_OAUTH_CLIENT_STATUS_LABEL_MAP } from '@/features/account/oauth/admin/copy';
import { AdminBadge } from '@/features/admin/client/components/statusBadges';

interface IAdminOAuthClientStatusBadgeProps {
	disabledAt: number | null;
}

export const AdminOAuthClientStatusBadge =
	memo<IAdminOAuthClientStatusBadgeProps>(
		function AdminOAuthClientStatusBadge({ disabledAt }) {
			const isDisabled = disabledAt !== null;

			return (
				<AdminBadge tone={isDisabled ? 'warning' : 'success'}>
					{isDisabled
						? ADMIN_OAUTH_CLIENT_STATUS_LABEL_MAP.disabled
						: ADMIN_OAUTH_CLIENT_STATUS_LABEL_MAP.active}
				</AdminBadge>
			);
		}
	);
