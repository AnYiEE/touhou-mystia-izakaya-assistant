import { type Metadata } from 'next';

import { type IAdminOAuthSearchParams } from '@/features/account/oauth/admin/searchParams';
import { AdminOAuthClientEditPageContent } from '@/features/account/oauth/admin/server/AdminOAuthClientEditPageContent';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface IAdminOAuthClientEditPageProps {
	params: Promise<{ id: string }>;
	searchParams: Promise<IAdminOAuthSearchParams>;
}

export async function generateMetadata({
	params,
}: Pick<IAdminOAuthClientEditPageProps, 'params'>): Promise<Metadata> {
	const { id } = await params;

	return { title: `OAuth客户端${id}` };
}

export default async function AdminOAuthClientEditPage({
	params,
	searchParams,
}: IAdminOAuthClientEditPageProps) {
	const { id } = await params;

	return (
		<AdminOAuthClientEditPageContent
			clientId={id}
			searchParams={searchParams}
		/>
	);
}
