import { type Metadata } from 'next';

import { AdminUsersPageContent } from '@/features/admin/server/AdminUsersPageContent';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: '用户管理' };

interface IAdminUsersPageProps {
	searchParams: Promise<{
		page?: string;
		query?: string;
		status?: string;
		verification_status?: string;
	}>;
}

export default function AdminUsersPage({ searchParams }: IAdminUsersPageProps) {
	return <AdminUsersPageContent searchParams={searchParams} />;
}
