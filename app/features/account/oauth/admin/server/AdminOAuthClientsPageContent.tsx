import AdminOAuthClientsClient from '@/features/account/oauth/admin/client/AdminOAuthClientsClient';
import { type IAdminOAuthSearchParams } from '@/features/account/oauth/admin/searchParams';

import { readAdminOAuthClientsInitialData } from './initialData/clientList';

interface IAdminOAuthClientsPageContentProps {
	searchParams: Promise<IAdminOAuthSearchParams>;
}

export async function AdminOAuthClientsPageContent({
	searchParams,
}: IAdminOAuthClientsPageContentProps) {
	return (
		<AdminOAuthClientsClient
			initialData={await readAdminOAuthClientsInitialData(searchParams)}
		/>
	);
}
