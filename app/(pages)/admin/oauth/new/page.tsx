import { type Metadata } from 'next';

import { AdminOAuthClientCreatePageContent } from '@/features/account/oauth/admin/server/AdminOAuthClientCreatePageContent';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: '新建OAuth客户端' };

export default function AdminOAuthClientCreatePage() {
	return <AdminOAuthClientCreatePageContent />;
}
