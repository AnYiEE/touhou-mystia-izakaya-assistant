import { faUsers } from '@fortawesome/free-solid-svg-icons';
import { type Metadata } from 'next';

import { AdminMessage } from '@/features/admin/client/components/feedback';
import {
	AdminHeader,
	AdminShell,
} from '@/features/admin/client/components/shell';
import { createAdminHref } from '@/features/admin/navigation';
import {
	getAdminAuthInitialDataMessage,
	readAdminAuthInitialData,
} from '@/features/admin/server/initialData/auth';
import { AccessUserDetailClient } from '@/features/featureAccess/admin/client/AccessUserDetailClient';
import { AccessAuthRequired } from '@/features/featureAccess/admin/server/AccessAuthRequired';
import {
	getAdminFeatureAccessUser,
	listAdminFeatureModules,
} from '@/features/featureAccess/admin/server/service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface IAdminAccessUserDetailPageProps {
	params: Promise<{ id: string }>;
	searchParams: Promise<{ page?: string; query?: string }>;
}

export async function generateMetadata({
	params,
}: IAdminAccessUserDetailPageProps): Promise<Metadata> {
	const { id } = await params;
	return { title: `用户访问权限${id}` };
}

export default async function AdminAccessUserDetailPage({
	params,
	searchParams,
}: IAdminAccessUserDetailPageProps) {
	const [{ id }, resolvedSearchParams] = await Promise.all([
		params,
		searchParams,
	]);
	const parsedPage = Number.parseInt(resolvedSearchParams.page ?? '1', 10);
	const page =
		Number.isSafeInteger(parsedPage) && parsedPage > 0 ? parsedPage : 1;
	const query = resolvedSearchParams.query ?? '';
	const listHref = createAdminHref('/admin/access/users', { page, query });
	const auth = await readAdminAuthInitialData(
		`/admin/access/users/${encodeURIComponent(id)}`
	);
	if (auth.admin === null) {
		return (
			<AccessAuthRequired
				message={getAdminAuthInitialDataMessage(auth)}
				title="用户访问配置"
			/>
		);
	}
	const [userResult, modules] = await Promise.all([
		getAdminFeatureAccessUser(id),
		listAdminFeatureModules(),
	]);
	if (userResult.status === 'error') {
		return (
			<AdminShell admin={auth.admin} isNavigationVisible>
				<AdminHeader
					backLink={{ href: listHref, label: '返回用户访问权限' }}
					breadcrumbs={[
						{ href: '/admin/access', label: '访问控制总览' },
						{ href: listHref, label: '用户访问权限' },
						{ label: '用户不存在' },
					]}
					icon={faUsers}
					subtitle={id}
					title="用户访问配置"
				/>
				<AdminMessage message="用户不存在或已被删除" />
			</AdminShell>
		);
	}

	return (
		<AccessUserDetailClient
			key={id}
			admin={auth.admin}
			initialData={userResult.data}
			listHref={listHref}
			modules={modules}
		/>
	);
}
