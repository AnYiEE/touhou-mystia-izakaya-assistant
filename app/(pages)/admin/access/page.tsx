import {
	faCubes,
	faKey,
	faLayerGroup,
	faShieldHalved,
	faUserLock,
} from '@fortawesome/free-solid-svg-icons';
import { type Metadata } from 'next';

import { AdminEntryLink } from '@/features/admin/client/components/entryLink';
import {
	AdminMetric,
	AdminMetricPanel,
	AdminPanel,
	AdminPanelTitle,
} from '@/features/admin/client/components/panels';
import {
	AdminHeader,
	AdminShell,
} from '@/features/admin/client/components/shell';
import {
	getAdminAuthInitialDataMessage,
	readAdminAuthInitialData,
} from '@/features/admin/server/initialData/auth';
import { AccessAuthRequired } from '@/features/featureAccess/admin/server/AccessAuthRequired';
import {
	listAdminFeatureGroups,
	listAdminFeatureModules,
} from '@/features/featureAccess/admin/server/service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: '访问控制总览' };

const ADMIN_ACCESS_ENTRIES = [
	{
		description: '功能模块与OAuth应用',
		href: '/admin/access/modules',
		icon: faCubes,
		label: '访问策略',
	},
	{
		description: '匿名额度与强制登录',
		href: '/admin/access/login-gate',
		icon: faKey,
		label: '登录门禁',
	},
	{
		description: '模块组合与成员',
		href: '/admin/access/groups',
		icon: faLayerGroup,
		label: '授权组',
	},
	{
		description: '用户覆盖与有效权限',
		href: '/admin/access/users',
		icon: faUserLock,
		label: '用户访问权限',
	},
] as const;

export default async function AdminAccessPage() {
	const auth = await readAdminAuthInitialData('/admin/access');
	if (auth.admin === null) {
		return (
			<AccessAuthRequired
				message={getAdminAuthInitialDataMessage(auth)}
				title="访问控制总览"
			/>
		);
	}
	const [modules, groups] = await Promise.all([
		listAdminFeatureModules(),
		listAdminFeatureGroups(),
	]);
	const restrictedCount = modules.modules.filter(
		(module) => module.access_level !== 'public'
	).length;

	return (
		<AdminShell admin={auth.admin} isNavigationVisible>
			<AdminHeader
				icon={faShieldHalved}
				subtitle="统一管理模块策略、授权组和用户覆盖"
				title="访问控制总览"
			/>
			<AdminMetricPanel className="sm:grid-cols-3">
				<AdminMetric label="功能模块" value={modules.modules.length} />
				<AdminMetric label="受限模块" value={restrictedCount} />
				<AdminMetric label="授权组" value={groups.groups.length} />
			</AdminMetricPanel>
			<AdminPanel>
				<AdminPanelTitle icon={faShieldHalved}>
					访问控制模块
				</AdminPanelTitle>
				<div className="grid gap-3 md:grid-cols-2">
					{ADMIN_ACCESS_ENTRIES.map((entry) => (
						<AdminEntryLink
							key={entry.href}
							description={entry.description}
							href={entry.href}
							icon={entry.icon}
							label={entry.label}
						/>
					))}
				</div>
			</AdminPanel>
		</AdminShell>
	);
}
