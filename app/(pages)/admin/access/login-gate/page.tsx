import { type Metadata } from 'next';

import {
	getAdminAuthInitialDataMessage,
	readAdminAuthInitialData,
} from '@/features/admin/server/initialData/auth';
import { AccessAuthRequired } from '@/features/featureAccess/admin/server/AccessAuthRequired';
import { LoginGateAdminClient } from '@/features/loginGate/admin/client/LoginGateAdminClient';
import { getAdminLoginGate } from '@/features/loginGate/server/service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: '登录门禁' };

export default async function AdminLoginGatePage() {
	const auth = await readAdminAuthInitialData('/admin/access/login-gate');
	if (auth.admin === null) {
		return (
			<AccessAuthRequired
				message={getAdminAuthInitialDataMessage(auth)}
				title="登录门禁"
			/>
		);
	}

	return (
		<LoginGateAdminClient
			admin={auth.admin}
			initialData={await getAdminLoginGate()}
		/>
	);
}
