import { type Metadata } from 'next';

import { type IAdminOAuthSearchParams } from '@/features/account/oauth/admin/searchParams';
import { AdminOAuthGrantsPageContent } from '@/features/account/oauth/admin/server/AdminOAuthGrantsPageContent';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'OAuth授权关系' };

interface IAdminOAuthGrantsPageProps {
	searchParams: Promise<IAdminOAuthSearchParams>;
}

export default function AdminOAuthGrantsPage({
	searchParams,
}: IAdminOAuthGrantsPageProps) {
	return <AdminOAuthGrantsPageContent searchParams={searchParams} />;
}
