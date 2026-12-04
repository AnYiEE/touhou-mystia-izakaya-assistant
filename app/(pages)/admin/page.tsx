import { type Metadata } from 'next';

import { AdminDashboardPageContent } from '@/features/admin/server/AdminDashboardPageContent';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: '管理后台' };

export default function AdminPage() {
	return <AdminDashboardPageContent />;
}
