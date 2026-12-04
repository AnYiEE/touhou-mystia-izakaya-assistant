import { checkAdminCredentialLoginEnabled } from '@/features/account/admin/server/auth';
import AdminDashboardClient from '@/features/admin/client/dashboard/AdminDashboardClient';

import {
	getAdminAuthInitialDataMessage,
	readAdminAuthInitialData,
} from './initialData/auth';

export async function AdminDashboardPageContent() {
	const auth = await readAdminAuthInitialData('/admin');

	return (
		<AdminDashboardClient
			initialData={{
				admin: auth.admin,
				credentialLoginEnabled: checkAdminCredentialLoginEnabled(),
				message: getAdminAuthInitialDataMessage(auth),
			}}
		/>
	);
}
