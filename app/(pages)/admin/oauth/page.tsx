import { type Metadata } from 'next';

import { type IAdminOAuthSearchParams } from '@/features/account/oauth/admin/searchParams';
import { AdminOAuthClientsPageContent } from '@/features/account/oauth/admin/server/AdminOAuthClientsPageContent';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'OAuth管理' };

interface IAdminOAuthClientsPageProps {
	searchParams: Promise<IAdminOAuthSearchParams>;
}

export default function AdminOAuthClientsPage({
	searchParams,
}: IAdminOAuthClientsPageProps) {
	return <AdminOAuthClientsPageContent searchParams={searchParams} />;
}
