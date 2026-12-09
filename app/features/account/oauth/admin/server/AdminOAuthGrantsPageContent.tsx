import AdminOAuthGrantsClient from '@/features/account/oauth/admin/client/AdminOAuthGrantsClient';
import { type IAdminOAuthSearchParams } from '@/features/account/oauth/admin/searchParams';

import { readAdminOAuthGrantsInitialData } from './initialData/grants';

interface IAdminOAuthGrantsPageContentProps {
	searchParams: Promise<IAdminOAuthSearchParams>;
}

export async function AdminOAuthGrantsPageContent({
	searchParams,
}: IAdminOAuthGrantsPageContentProps) {
	return (
		<AdminOAuthGrantsClient
			initialData={await readAdminOAuthGrantsInitialData(searchParams)}
		/>
	);
}
