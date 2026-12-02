import { type Metadata } from 'next';

import AdminEmailVerificationClient from '@/features/account/emailVerification/admin/client/AdminEmailVerificationClient';
import { readAdminEmailVerificationInitialData } from '@/features/admin/server/initialData/emailVerification';

interface IProps {
	searchParams: Promise<{
		page?: string;
		query?: string;
		send_status?: string;
		verification_status?: string;
	}>;
}

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: '邮箱验证' };

export default async function AdminEmailVerificationPage({
	searchParams,
}: IProps) {
	return (
		<AdminEmailVerificationClient
			initialData={await readAdminEmailVerificationInitialData(
				searchParams
			)}
		/>
	);
}
