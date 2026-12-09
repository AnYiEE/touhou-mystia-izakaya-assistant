import AdminOAuthClientForm from '@/features/account/oauth/admin/client/AdminOAuthClientForm';
import { type IAdminOAuthSearchParams } from '@/features/account/oauth/admin/searchParams';

import { readAdminOAuthClientEditInitialData } from './initialData/clientForm';

interface IAdminOAuthClientEditPageContentProps {
	clientId: string;
	searchParams: Promise<IAdminOAuthSearchParams>;
}

export async function AdminOAuthClientEditPageContent({
	clientId,
	searchParams,
}: IAdminOAuthClientEditPageContentProps) {
	const { initialData, listHref } = await readAdminOAuthClientEditInitialData(
		clientId,
		searchParams
	);

	return (
		<AdminOAuthClientForm
			clientId={clientId}
			initialData={initialData}
			listHref={listHref}
			mode="edit"
		/>
	);
}
