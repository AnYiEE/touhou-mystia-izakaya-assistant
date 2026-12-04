import AdminUsersClient from '@/features/admin/client/users/AdminUsersClient';

import { readAdminUsersInitialData } from './initialData/users';

interface IAdminUsersPageContentProps {
	searchParams: Promise<{
		page?: string;
		query?: string;
		status?: string;
		verification_status?: string;
	}>;
}

export async function AdminUsersPageContent({
	searchParams,
}: IAdminUsersPageContentProps) {
	return (
		<AdminUsersClient
			initialData={await readAdminUsersInitialData(searchParams)}
		/>
	);
}
