import { type IconDefinition } from '@fortawesome/fontawesome-svg-core';
import {
	faBullhorn,
	faClipboardList,
	faCubes,
	faDoorOpen,
	faEnvelope,
	faKey,
	faLayerGroup,
	faListCheck,
	faRotate,
	faServer,
	faShieldHalved,
	faUserLock,
	faUsers,
} from '@fortawesome/free-solid-svg-icons';

export interface IAdminNavigationItem {
	href: string;
	icon: IconDefinition;
	id:
		| 'access-groups'
		| 'access-modules'
		| 'access-overview'
		| 'access-users'
		| 'announcements'
		| 'audit'
		| 'email-verification'
		| 'login-gate'
		| 'sso-callbacks'
		| 'sso-clients'
		| 'sso-grants'
		| 'sso-tickets'
		| 'users';
	isActive: (pathname: string) => boolean;
	label: string;
}

export interface IAdminNavigationGroup {
	icon: IconDefinition;
	id: 'access' | 'operations' | 'sso' | 'users-account';
	label: string;
	sections: ReadonlyArray<IAdminNavigationSection>;
}

export interface IAdminNavigationSection {
	id: string;
	items: ReadonlyArray<IAdminNavigationItem>;
	label?: string;
}

export type TAdminNavigationEntry =
	| { item: IAdminNavigationItem; type: 'link' }
	| { group: IAdminNavigationGroup; type: 'group' };

function isExactPath(pathname: string, path: string) {
	return pathname === path;
}

function isPathOrDescendant(pathname: string, path: string) {
	return pathname === path || pathname.startsWith(`${path}/`);
}

function isUserManagementPath(pathname: string) {
	return pathname === '/admin/users' || pathname.startsWith('/admin/users/');
}

function isSsoClientPath(pathname: string) {
	if (pathname === '/admin/sso' || pathname === '/admin/sso/new') {
		return true;
	}
	if (!pathname.startsWith('/admin/sso/')) {
		return false;
	}

	const [segment] = pathname.slice('/admin/sso/'.length).split('/');

	return (
		segment !== undefined &&
		segment !== '' &&
		segment !== 'callbacks' &&
		segment !== 'grants' &&
		segment !== 'tickets'
	);
}

const USER_MANAGEMENT_ITEM: IAdminNavigationItem = {
	href: '/admin/users',
	icon: faUsers,
	id: 'users',
	isActive: isUserManagementPath,
	label: '用户管理',
};

export const ADMIN_NAVIGATION_ENTRIES: ReadonlyArray<TAdminNavigationEntry> = [
	{
		group: {
			icon: faUsers,
			id: 'users-account',
			label: '用户与账号',
			sections: [
				{
					id: 'users-account',
					items: [
						USER_MANAGEMENT_ITEM,
						{
							href: '/admin/email-verification',
							icon: faEnvelope,
							id: 'email-verification',
							isActive: (pathname) =>
								isExactPath(
									pathname,
									'/admin/email-verification'
								),
							label: '邮箱验证',
						},
					],
				},
			],
		},
		type: 'group',
	},
	{
		group: {
			icon: faShieldHalved,
			id: 'access',
			label: '访问与授权',
			sections: [
				{
					id: 'access-overview',
					items: [
						{
							href: '/admin/access',
							icon: faDoorOpen,
							id: 'access-overview',
							isActive: (pathname) =>
								isExactPath(pathname, '/admin/access'),
							label: '访问控制总览',
						},
					],
				},
				{
					id: 'access-policy',
					items: [
						{
							href: '/admin/access/modules',
							icon: faCubes,
							id: 'access-modules',
							isActive: (pathname) =>
								isExactPath(
									pathname,
									'/admin/access/modules'
								) ||
								isExactPath(pathname, '/admin/access/apps'),
							label: '访问策略',
						},
						{
							href: '/admin/access/login-gate',
							icon: faKey,
							id: 'login-gate',
							isActive: (pathname) =>
								isExactPath(
									pathname,
									'/admin/access/login-gate'
								),
							label: '登录门禁',
						},
					],
					label: '策略配置',
				},
				{
					id: 'access-grants',
					items: [
						{
							href: '/admin/access/groups',
							icon: faLayerGroup,
							id: 'access-groups',
							isActive: (pathname) =>
								isPathOrDescendant(
									pathname,
									'/admin/access/groups'
								),
							label: '授权组',
						},
						{
							href: '/admin/access/users',
							icon: faUserLock,
							id: 'access-users',
							isActive: (pathname) =>
								isPathOrDescendant(
									pathname,
									'/admin/access/users'
								),
							label: '用户访问权限',
						},
					],
					label: '授权管理',
				},
			],
		},
		type: 'group',
	},
	{
		group: {
			icon: faServer,
			id: 'sso',
			label: 'SSO',
			sections: [
				{
					id: 'sso',
					items: [
						{
							href: '/admin/sso',
							icon: faServer,
							id: 'sso-clients',
							isActive: isSsoClientPath,
							label: 'SSO客户端',
						},
						{
							href: '/admin/sso/grants',
							icon: faListCheck,
							id: 'sso-grants',
							isActive: (pathname) =>
								isExactPath(pathname, '/admin/sso/grants'),
							label: 'SSO授权关系',
						},
						{
							href: '/admin/sso/callbacks',
							icon: faRotate,
							id: 'sso-callbacks',
							isActive: (pathname) =>
								isExactPath(pathname, '/admin/sso/callbacks') ||
								isExactPath(
									pathname,
									'/admin/sso/callbacks/history'
								),
							label: 'Callback投递',
						},
						{
							href: '/admin/sso/tickets',
							icon: faKey,
							id: 'sso-tickets',
							isActive: (pathname) =>
								isExactPath(pathname, '/admin/sso/tickets'),
							label: 'Tickets',
						},
					],
				},
			],
		},
		type: 'group',
	},
	{
		group: {
			icon: faBullhorn,
			id: 'operations',
			label: '站点运营',
			sections: [
				{
					id: 'operations',
					items: [
						{
							href: '/admin/announcements',
							icon: faBullhorn,
							id: 'announcements',
							isActive: (pathname) =>
								isPathOrDescendant(
									pathname,
									'/admin/announcements'
								),
							label: '站点通知',
						},
						{
							href: '/admin/audit',
							icon: faClipboardList,
							id: 'audit',
							isActive: (pathname) =>
								isExactPath(pathname, '/admin/audit'),
							label: '审计日志',
						},
					],
				},
			],
		},
		type: 'group',
	},
] as const;

export function getAdminNavigationGroupItems(
	group: IAdminNavigationGroup
): ReadonlyArray<IAdminNavigationItem> {
	return group.sections.flatMap((section) => section.items);
}

const ADMIN_NAVIGATION_ITEMS: ReadonlyArray<IAdminNavigationItem> =
	ADMIN_NAVIGATION_ENTRIES.flatMap((entry) =>
		entry.type === 'link'
			? [entry.item]
			: getAdminNavigationGroupItems(entry.group)
	);

export function getAdminNavigationItemForPathname(
	pathname: string
): IAdminNavigationItem | undefined {
	return ADMIN_NAVIGATION_ITEMS.find((item) => item.isActive(pathname));
}

export function getAdminNavigationGroupForPathname(
	pathname: string
): IAdminNavigationGroup | undefined {
	for (const entry of ADMIN_NAVIGATION_ENTRIES) {
		if (
			entry.type === 'group' &&
			getAdminNavigationGroupItems(entry.group).some((item) =>
				item.isActive(pathname)
			)
		) {
			return entry.group;
		}
	}

	return undefined;
}
