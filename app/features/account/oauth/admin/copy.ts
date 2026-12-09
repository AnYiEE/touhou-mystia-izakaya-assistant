import type { IAdminOAuthClientSecretRecord } from '@/features/account/contracts';

export const ADMIN_OAUTH_MESSAGE_MAP = {
	clientConfigReading: '正在读取OAuth客户端配置',
	clientCreatedSaveSecret: 'OAuth客户端已创建，请保存本次显示的客户端Secret',
	clientDeleteFailed: '删除OAuth客户端失败',
	clientEnabled: 'OAuth客户端已启用',
	clientListReading: '正在读取OAuth客户端',
	clientReadFailed: '读取OAuth客户端失败',
	clientSaved: 'OAuth客户端和Secret备注已保存',
	clientSavedOnly: 'OAuth客户端已保存',
	clientSavedSavingSecret: 'OAuth客户端已保存，正在保存Secret备注',
	clientSaveFailed: '保存OAuth客户端或Secret备注失败',
	clientSecretCreationNotice:
		'创建后会显示一次客户端Secret，后台仅展示Secret元数据和Hash前缀',
	clientSecretDisabled: 'OAuth客户端Secret已禁用',
	clientSecretEnabled: 'OAuth客户端Secret已启用',
	clientSecretGenerateFailed: '生成OAuth客户端Secret失败',
	clientSecretReadFailed: '读取OAuth客户端Secret失败',
	clientSecretRevoked: 'OAuth客户端Secret已撤销',
	clientSecretRevokeFailed: '撤销OAuth客户端Secret失败',
	clientSecretsEmpty: '暂无客户端Secret',
	clientSecretStatusUpdateFailed: '更新OAuth客户端Secret状态失败',
	clientStatusUpdateFailed: '更新OAuth客户端状态失败',
	clientSummaryReadFailed: '读取OAuth客户端摘要失败',
	grantBatchRevokeFailed: '批量撤销OAuth授权失败',
	grantListReading: '正在读取授权关系',
	grantReadFailed: '读取OAuth授权关系失败',
	grantUsersEmpty: '暂无授权用户',
	grantUsersReadFailed: '读取授权用户失败',
	notRead: '未读取',
} as const;

export const ADMIN_OAUTH_CLIENT_STATUS_LABEL_MAP = {
	active: '已启用',
	disabled: '已禁用',
} as const;

export const ADMIN_OAUTH_CLIENT_SECRET_STATUS_LABEL_MAP = {
	active: '可用',
	disabled: '已禁用',
	revoked: '已撤销',
} as const satisfies Record<IAdminOAuthClientSecretRecord['status'], string>;

export const ADMIN_OAUTH_LOGOUT_CONFIGURATION_LABEL_MAP = {
	configured: '已配置',
	missing: '无',
	paused: '已暂停',
} as const;

export const ADMIN_OAUTH_CLIENT_STATUS_FILTER_OPTIONS = [
	{ label: '全部状态', value: '' },
	{ label: ADMIN_OAUTH_CLIENT_STATUS_LABEL_MAP.active, value: 'active' },
	{ label: ADMIN_OAUTH_CLIENT_STATUS_LABEL_MAP.disabled, value: 'disabled' },
] as const;

export const ADMIN_OAUTH_LOGOUT_CONFIGURATION_FILTER_OPTIONS = [
	{ label: '全部Back-Channel Logout', value: '' },
	{
		label: `${ADMIN_OAUTH_LOGOUT_CONFIGURATION_LABEL_MAP.configured}Back-Channel Logout`,
		value: 'configured',
	},
	{ label: '未配置Back-Channel Logout', value: 'missing' },
] as const;

export const ADMIN_OAUTH_GRANT_PRESENCE_FILTER_OPTIONS = [
	{ label: '全部授权', value: '' },
	{ label: '已有授权', value: 'has' },
	{ label: '暂无授权', value: 'none' },
] as const;

export const ADMIN_OAUTH_GRANT_CLIENT_STATUS_FILTER_OPTIONS = [
	{ label: '全部客户端', value: '' },
	{ label: '正常客户端', value: 'active' },
	{ label: '已禁用客户端', value: 'disabled' },
] as const;

export const ADMIN_OAUTH_GRANT_USER_STATUS_FILTER_OPTIONS = [
	{ label: '全部用户', value: '' },
	{ label: '正常用户', value: 'active' },
	{ label: '已禁用用户', value: 'disabled' },
	{ label: '已删除用户', value: 'deleted' },
] as const;

export function createAdminOAuthGrantBatchResultMessage({
	failedCount,
	failureMessage,
	successfulCount,
}: {
	failedCount: number;
	failureMessage: string | null;
	successfulCount: number;
}) {
	if (failedCount === 0) {
		return `已撤销${successfulCount}条OAuth授权`;
	}

	return `已撤销${successfulCount}条OAuth授权，${failedCount}条失败${failureMessage === null ? '' : `：${failureMessage}`}`;
}
