import AdminOAuthClientForm from '@/features/account/oauth/admin/client/AdminOAuthClientForm';

import { readAdminOAuthClientCreateInitialData } from './initialData/clientForm';

export async function AdminOAuthClientCreatePageContent() {
	return (
		<AdminOAuthClientForm
			initialData={await readAdminOAuthClientCreateInitialData()}
			mode="create"
		/>
	);
}
