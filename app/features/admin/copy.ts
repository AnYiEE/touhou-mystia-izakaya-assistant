import { type TUserStatus } from '@/domain/account/contracts';

export const ADMIN_LOGIN_SUBTITLE = '管理账号、访问权限与站点运营';

export const ADMIN_MESSAGE_MAP = {
	adminAuthCheckFailed: '检查管理员登录状态失败',
	adminLoginFailed: '管理员登录失败',
	adminLogoutFailed: '退出管理员失败',
	adminSessionCheckFailed: '管理员会话检查失败',
	adminSessionChecking: '正在校验管理员会话',
	adminSessionExpired: '管理员登录已失效，请重新登录',
	adminSessionReading: '正在读取管理员会话',
	adminSignInRequired: '请先登录管理后台',
	adminStateReadFailed: '读取管理员状态失败',
	auditLogReadFailed: '读取审计日志失败',
	auditLogReading: '正在读取审计日志',
	auditQueryTooShort: '搜索关键字至少需要2个字符',
	oauthClientDisabled: 'OAuth客户端已禁用',
	oauthGrantEmpty: '暂无OAuth授权',
	oauthGrantReadFailed: '读取OAuth授权失败',
	oauthGrantRevokeAllFailed: '撤销全部OAuth授权失败',
	oauthGrantRevoked: 'OAuth授权已撤销',
	oauthGrantRevokeFailed: '撤销OAuth授权失败',
	oauthGrantUserDisabledLogoutNotice:
		'禁用用户会撤销其OAuth令牌，并向已配置Back-Channel Logout的客户端发送注销通知。',
	operationFailed: '操作失败',
	userDetailReadFailed: '读取用户详情失败',
	userDetailReading: '正在读取账号资料',
	userDetailTargetSwitching: '正在切换目标用户',
	userDetailTargetSyncing: '同步目标用户资料',
	userDetailWaiting: '等待详情数据',
	userListReadFailed: '读取用户列表失败',
	userListReading: '正在读取用户列表',
} as const;

export const ADMIN_STATUS_LABEL_MAP = {
	loading: '加载中',
	reading: '读取中',
	retry: '重试',
	sessionReading: '读取会话状态',
} as const;

export const ADMIN_USER_STATUS_LABEL_MAP = {
	active: '正常',
	deleted: '已删除',
	disabled: '已禁用',
} as const satisfies Record<TUserStatus, string>;

export const ADMIN_CLIENT_ERROR_MESSAGE_MAP: Record<string, string> = {
	'admin-session-expired': ADMIN_MESSAGE_MAP.adminSessionExpired,
	'announcement-conflict': '通知已被其他管理员更新，请刷新后再编辑',
	'announcement-not-found': '通知不存在或已被删除',
	'announcement-not-visible':
		'通知当前不可见，请检查启用状态、时间和受众设置',
	'client-disabled': ADMIN_MESSAGE_MAP.oauthClientDisabled,
	'email-verification-domain-blocked': '该邮箱域名已加入黑名单',
	'email-verification-domain-invalid':
		'请输入有效的邮箱域名，例如example.com',
	'email-verification-email-conflict': '该邮箱已被其他账号使用',
	'email-verification-email-unavailable': '该邮箱域名无法接收验证邮件',
	'email-verification-mail-not-configured':
		'发信服务尚未正确配置，请先完成服务端配置',
	'email-verification-missing-pending': '该用户没有待验证的邮箱',
	'email-verification-missing-verification': '该用户没有已验证的邮箱',
	'email-verification-policy-quota-exceeded':
		'邮件发送额度已用尽，请检查邮件服务商额度',
	'email-verification-policy-rate-limited': '邮件发送频率受限，请稍后重试',
	'email-verification-policy-rejected':
		'邮件发送被服务商策略拒绝，请检查发信配置或内容',
	'email-verification-recipient-error':
		'收件地址不可用，请检查邮箱地址或更换邮箱',
	'email-verification-send-configuration-error':
		'验证邮件服务配置异常，请查看服务端日志',
	'email-verification-send-in-progress': '验证邮件正在发送，请稍候',
	'email-verification-send-temporary-error': '暂时无法确认验证邮件是否已发送',
	'email-verification-send-unknown-error':
		'验证邮件发送结果未知，请检查收件箱和服务端日志',
	'feature-access-group-invalid': '授权组名称或说明不符合要求',
	'feature-access-group-name-conflict': '授权组名称已存在',
	'feature-access-group-not-found': '授权组不存在或已被删除',
	'feature-access-module-invalid': '功能模块不存在或已不可用',
	'feature-access-user-invalid': '用户不存在、重复或状态无效',
	'feature-access-user-not-found': '用户不存在或已被删除',
	'feature-disabled': '功能暂不可用',
	'invalid-object-structure': '提交内容格式无效，请检查后重试',
	'invalid-password-rule': '新密码不符合密码规则',
	'invalid-user-status': '用户状态无效，无法完成操作',
	'last-active-secret': '至少需要保留一个可用的客户端Secret',
	'oauth-client-conflict': 'OAuth客户端ID已存在，请更换后重试',
	'oauth-client-not-found': 'OAuth客户端不存在或已被删除',
	'oauth-client-secret-not-found': 'OAuth客户端Secret不存在或已被删除',
	'oauth-grant-not-found': 'OAuth授权不存在或已被撤销',
	'payload-too-large': '提交内容过大',
	'rate-limit': '操作过于频繁，请稍后重试',
	'server-misconfigured': '服务器配置异常，请查看服务端日志',
	'target-user-not-found': '目标用户不存在或已被删除',
	unauthorized: ADMIN_MESSAGE_MAP.adminSessionExpired,
	'update-not-applied': '数据已变化，请刷新后重试',
	'user-deleted': '用户已删除，无法完成操作',
};

export const ADMIN_CLIENT_REQUEST_FALLBACK_MESSAGE_MAP = {
	networkFailed: '网络连接失败，请稍后重试。',
	rateLimited: '操作过于频繁，请稍后重试。',
	serverFailed: '服务器暂时无法完成操作，请稍后重试。',
	unexpected: '操作失败，请稍后重试。',
} as const;

export const ADMIN_USER_STATUS_FILTER_OPTIONS = [
	{ label: '全部状态', value: 'all' },
	{ label: ADMIN_USER_STATUS_LABEL_MAP.active, value: 'active' },
	{ label: ADMIN_USER_STATUS_LABEL_MAP.disabled, value: 'disabled' },
	{ label: ADMIN_USER_STATUS_LABEL_MAP.deleted, value: 'deleted' },
] as const satisfies Array<{ label: string; value: TUserStatus | 'all' }>;

export function createAdminOAuthGrantRevokeAllSuccessMessage(
	revokedCount: number | undefined
) {
	return `OAuth授权已全部撤销${
		revokedCount === undefined ? '' : `：${revokedCount}个`
	}`;
}

export function createAdminRateLimitErrorMessage(retryAfterSeconds: number) {
	return `操作过于频繁，请${Math.ceil(retryAfterSeconds)}秒后重试。`;
}

export function createAdminSuccessWithDetailRefreshFailureMessage(
	successMessage: string,
	detailErrorMessage: string
) {
	return `${successMessage}，但详情刷新失败：${detailErrorMessage}`;
}
