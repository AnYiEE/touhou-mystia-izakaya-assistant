import type { IAdminAuditLogListData } from '@/features/account/contracts';

export type TActorTypeFilter =
	'' | IAdminAuditLogListData['logs'][number]['actor_type'];

export type TScopeFilter = '' | 'account' | 'announcement' | 'oauth';

export const actorTypeOptions = [
	{ label: '全部操作者', value: '' },
	{ label: '管理员', value: 'admin' },
	{ label: '客户端', value: 'client' },
	{ label: '系统', value: 'system' },
	{ label: '用户', value: 'user' },
] as const;

export const scopeOptions = [
	{ label: '全部范围', value: '' },
	{ label: '账号', value: 'account' },
	{ label: '通知', value: 'announcement' },
	{ label: 'OAuth', value: 'oauth' },
] as const;

const auditScopeLabelMap = {
	account: '账号',
	announcement: '通知',
	oauth: 'OAuth',
} as const;

const auditActorTypeLabelMap = {
	admin: '管理员',
	client: '客户端',
	system: '系统',
	user: '用户',
} as const;

const auditTargetTypeLabelMap: Record<string, string> = {
	announcement: '站点通知',
	announcement_records: '通知维护记录',
	feature_access_group: '授权组',
	feature_module: '功能模块',
	login_gate: '登录门禁',
	oauth_client: 'OAuth客户端',
	oauth_client_secret: 'OAuth客户端密钥',
	oauth_grant: 'OAuth授权关系',
	sso_callback_queue: '历史SSO Callback队列',
	sso_ticket: '历史SSO Ticket',
	user: '用户',
};

const auditActionLabelMap: Record<string, string> = {
	'account-sync-rebuilt': '用户重建云端同步数据',
	'admin-archive-announcement': '管理员归档站点通知',
	'admin-cleanup-announcement-records': '管理员清理通知历史',
	'admin-cleanup-expired-sso-tickets': '管理员清理历史SSO Ticket',
	'admin-cleanup-sso-callback-deliveries': '管理员清理历史SSO Callback',
	'admin-clear-user-data': '管理员清空用户云端数据',
	'admin-create-announcement': '管理员创建站点通知',
	'admin-create-oauth-client': '管理员创建OAuth客户端',
	'admin-create-oauth-client-secret': '管理员生成OAuth客户端密钥',
	'admin-delete-oauth-client': '管理员删除OAuth客户端',
	'admin-delete-user-sessions': '管理员踢出用户登录设备',
	'admin-disable-announcement': '管理员停用站点通知',
	'admin-disable-user': '管理员禁用用户',
	'admin-discard-sso-callback': '管理员丢弃历史SSO Callback队列项',
	'admin-dispatch-sso-callbacks': '管理员立即投递历史SSO Callback',
	'admin-email-verification-bypass': '管理员人工通过邮箱验证',
	'admin-email-verification-domain-reset': '邮箱验证因域名黑名单被重置',
	'admin-email-verification-domain-updated': '管理员更新邮箱域名黑名单',
	'admin-email-verification-enabled': '管理员更新邮箱验证全局开关',
	'admin-email-verification-resend': '管理员重新发送验证邮件',
	'admin-email-verification-revoke': '管理员撤销邮箱验证人工通过',
	'admin-email-verification-revoke-email': '管理员撤销邮箱验证',
	'admin-email-verification-validate': '管理员验证待验证的邮箱',
	'admin-enable-announcement': '管理员启用站点通知',
	'admin-enable-user': '管理员启用用户',
	'admin-feature-group-created': '管理员创建授权组',
	'admin-feature-group-deleted': '管理员删除授权组',
	'admin-feature-group-updated': '管理员更新授权组',
	'admin-feature-policy-updated': '管理员更新功能模块策略',
	'admin-login-gate-reset': '管理员重置登录门禁匿名事件',
	'admin-login-gate-updated': '管理员更新登录门禁设置',
	'admin-reset-user-password': '管理员重置用户密码',
	'admin-restore-announcement': '管理员恢复站点通知',
	'admin-restore-user': '管理员恢复用户',
	'admin-retry-sso-callback': '管理员重试历史SSO Callback队列项',
	'admin-revoke-oauth-client-grants': '管理员撤销客户端全部授权',
	'admin-revoke-oauth-client-secret': '管理员撤销OAuth客户端密钥',
	'admin-revoke-oauth-grant': '管理员撤销单个OAuth授权',
	'admin-revoke-sso-client-tickets': '管理员撤销历史SSO客户端Ticket',
	'admin-revoke-user-oauth-grants': '管理员撤销用户全部OAuth授权',
	'admin-revoke-user-sso-tickets': '管理员撤销历史用户SSO Ticket',
	'admin-update-announcement': '管理员更新站点通知',
	'admin-update-oauth-client': '管理员更新OAuth客户端',
	'admin-update-oauth-client-secret': '管理员更新OAuth客户端密钥',
	'admin-user-feature-access-updated': '管理员更新用户访问权限',
	'email-verification-alias-conflict-revoked': '因邮箱别名重复撤销验证',
	'email-verification-failed': '邮箱验证失败',
	'email-verification-send-failed': '验证邮件发送失败',
	'email-verification-sent': '验证邮件发送成功',
	'email-verification-succeeded': '邮箱验证成功',
	'user-authorize-oauth-client': '用户授权OAuth客户端',
	'user-change-nickname': '用户修改昵称',
	'user-change-password': '用户修改密码',
	'user-change-username': '用户修改用户名',
	'user-clear-account-data': '用户清空云端数据',
	'user-delete-account': '用户删除账号',
	'user-delete-passkey': '用户删除通行密钥',
	'user-email-verification-email-changed': '用户变更待验证的邮箱',
	'user-email-verification-removed': '用户移除已验证的邮箱',
	'user-export-account-data': '用户导出账号数据',
	'user-login-failed': '用户登录失败',
	'user-login-succeeded': '用户登录成功',
	'user-logout-all-sessions': '用户退出全部设备',
	'user-logout-session': '用户退出登录',
	'user-password-reset-failed': '用户密码找回失败',
	'user-password-reset-send-failed': '找回密码邮件发送失败',
	'user-password-reset-sent': '找回密码邮件发送成功',
	'user-password-reset-succeeded': '用户找回密码成功',
	'user-register-account': '用户注册账号',
	'user-register-account-with-passkey': '用户使用通行密钥注册账号',
	'user-register-passkey': '用户添加通行密钥',
	'user-revoke-oauth-grant': '用户撤销OAuth授权',
	'user-revoke-session': '用户撤销登录设备',
	'user-set-initial-password': '用户设置初始密码',
};

export const auditFilterReferenceGroups = [
	{
		label: '范围',
		values: scopeOptions
			.filter((option) => option.value !== '')
			.map((option) => ({ label: option.label, value: option.value })),
	},
	{
		label: '动作',
		values: Object.entries(auditActionLabelMap).map(([value, label]) => ({
			label,
			value,
		})),
	},
	{
		label: '操作者类型',
		values: actorTypeOptions
			.filter((option) => option.value !== '')
			.map((option) => ({ label: option.label, value: option.value })),
	},
	{
		label: '目标类型',
		values: Object.entries(auditTargetTypeLabelMap).map(
			([value, label]) => ({ label, value })
		),
	},
] as const;

export function getScopeLabel(scope: TScopeFilter) {
	return (
		scopeOptions.find((option) => option.value === scope)?.label ?? scope
	);
}

export function getAuditScopeLabel(scope: string) {
	return auditScopeLabelMap[scope as keyof typeof auditScopeLabelMap];
}

export function getAuditActorTypeLabel(actorType: string) {
	return auditActorTypeLabelMap[
		actorType as keyof typeof auditActorTypeLabelMap
	];
}

export function getAuditTargetTypeLabel(targetType: string) {
	return auditTargetTypeLabelMap[targetType] ?? targetType;
}

export function getAuditActionLabel(action: string) {
	return auditActionLabelMap[action] ?? action;
}

export function createAdminAuditUserHref(userId: string) {
	return `/admin/users/${encodeURIComponent(userId)}`;
}
