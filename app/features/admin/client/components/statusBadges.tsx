'use client';

import { cn } from '@heroui/theme';
import { type PropsWithChildren, memo } from 'react';

import { type TUserStatus } from '@/domain/account/contracts';

import type {
	IAccountEmailVerificationProfile,
	TAdminEmailVerificationStatus,
} from '@/features/account/contracts';
import { ADMIN_USER_STATUS_LABEL_MAP } from '@/features/admin/copy';

const STATUS_META_MAP = {
	active: { label: ADMIN_USER_STATUS_LABEL_MAP.active, tone: 'success' },
	deleted: { label: ADMIN_USER_STATUS_LABEL_MAP.deleted, tone: 'danger' },
	disabled: { label: ADMIN_USER_STATUS_LABEL_MAP.disabled, tone: 'warning' },
} as const satisfies Record<
	TUserStatus,
	{ label: string; tone: TAdminBadgeTone }
>;

export const ADMIN_EMAIL_VERIFICATION_STATUS_LABEL_MAP = {
	admin: '已验证（管理员）',
	pending: '邮件待确认',
	unverified: '未验证',
	verified: '已验证',
} as const satisfies Record<TAdminEmailVerificationStatus, string>;

const EMAIL_VERIFICATION_STATUS_META_MAP = {
	admin: {
		label: ADMIN_EMAIL_VERIFICATION_STATUS_LABEL_MAP.admin,
		tone: 'primary',
	},
	pending: {
		label: ADMIN_EMAIL_VERIFICATION_STATUS_LABEL_MAP.pending,
		tone: 'warning',
	},
	unverified: {
		label: ADMIN_EMAIL_VERIFICATION_STATUS_LABEL_MAP.unverified,
		tone: 'danger',
	},
	verified: {
		label: ADMIN_EMAIL_VERIFICATION_STATUS_LABEL_MAP.verified,
		tone: 'success',
	},
} as const satisfies Record<
	TAdminEmailVerificationStatus,
	{ label: string; tone: TAdminBadgeTone }
>;

const BADGE_TONE_CLASS_NAME_MAP = {
	danger: 'border-danger/30 bg-danger/15 text-danger-700 dark:text-danger-600',
	default: 'border-default-300 bg-default/30 text-foreground-500',
	primary:
		'border-primary/30 bg-primary/15 text-primary-700 dark:text-primary',
	success:
		'border-success/30 bg-success/15 text-success-700 dark:text-success',
	warning:
		'border-warning/30 bg-warning/20 text-warning-700 dark:text-warning-600',
} as const;
type TAdminBadgeTone = keyof typeof BADGE_TONE_CLASS_NAME_MAP;
interface IAdminBadgeProps extends PropsWithChildren<
	Pick<HTMLSpanElementAttributes, 'className'>
> {
	tone?: TAdminBadgeTone;
}

export const AdminBadge = memo<IAdminBadgeProps>(function AdminBadge({
	children,
	className,
	tone = 'default',
}) {
	return (
		<span
			className={cn(
				'inline-flex h-7 items-center rounded-small border px-2 text-tiny font-medium',
				BADGE_TONE_CLASS_NAME_MAP[tone],
				className
			)}
		>
			{children}
		</span>
	);
});

interface IAdminStatusBadgeProps {
	status: TUserStatus;
}

export const AdminStatusBadge = memo<IAdminStatusBadgeProps>(
	function AdminStatusBadge({ status }) {
		const meta = STATUS_META_MAP[status];

		return <AdminBadge tone={meta.tone}>{meta.label}</AdminBadge>;
	}
);

interface IAdminEmailVerificationStatusBadgeProps {
	status: TAdminEmailVerificationStatus;
}

export const AdminEmailVerificationStatusBadge =
	memo<IAdminEmailVerificationStatusBadgeProps>(
		function AdminEmailVerificationStatusBadge({ status }) {
			const meta = EMAIL_VERIFICATION_STATUS_META_MAP[status];

			return <AdminBadge tone={meta.tone}>{meta.label}</AdminBadge>;
		}
	);

export function getAdminEmailVerificationStatus(
	emailVerification: Pick<
		IAccountEmailVerificationProfile,
		'admin_bypass_at' | 'pending_email' | 'verified_at'
	>
): TAdminEmailVerificationStatus {
	if (emailVerification.admin_bypass_at !== null) {
		return 'admin';
	}
	if (emailVerification.verified_at !== null) {
		return 'verified';
	}
	if (emailVerification.pending_email !== null) {
		return 'pending';
	}

	return 'unverified';
}

export function getAdminStatusLabel(status: TUserStatus) {
	return STATUS_META_MAP[status].label;
}
