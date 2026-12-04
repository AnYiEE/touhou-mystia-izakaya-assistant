'use client';

import { AdminContextNav } from '@/features/admin/client/components/contextNav';

const CALLBACK_VIEW_ITEMS = [
	{ href: '/admin/sso/callbacks', label: 'Callback队列' },
	{ href: '/admin/sso/callbacks/history', label: '投递历史' },
] as const;

export function AdminSsoCallbackNavigation() {
	return (
		<AdminContextNav
			ariaLabel="Callback投递视图"
			items={CALLBACK_VIEW_ITEMS}
		/>
	);
}
