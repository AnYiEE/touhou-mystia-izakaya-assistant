import { type TEmailVerificationSendStatus } from '@/domain/account/contracts';

import {
	EMAIL_VERIFICATION_ERROR_CODE_MAP,
	type TEmailVerificationErrorCode,
} from '@/features/account/emailVerification/contracts';

export const ADMIN_EMAIL_VERIFICATION_SEND_STATUS_LABEL_MAP = {
	config_error: '发信配置错误',
	pending: '发送中',
	policy_error: '频率、额度或发送策略受限',
	recipient_error: '收件地址不可用',
	request_error: '请求或内容错误',
	succeeded: '已发送',
	temporary_error: '临时服务故障',
	unknown_error: '未知错误',
} as const satisfies Record<TEmailVerificationSendStatus, string>;

const ADMIN_EMAIL_VERIFICATION_APPLICATION_ERROR_LABEL_MAP: Readonly<
	Partial<Record<TEmailVerificationErrorCode, string>>
> = {
	[EMAIL_VERIFICATION_ERROR_CODE_MAP.accountDisabled]: '账号不可用',
	[EMAIL_VERIFICATION_ERROR_CODE_MAP.cooldown]: '账号发送冷却中',
	[EMAIL_VERIFICATION_ERROR_CODE_MAP.emailAlreadyVerified]:
		'邮箱已绑定到当前账号',
	[EMAIL_VERIFICATION_ERROR_CODE_MAP.emailConflict]: '邮箱已被其他账号使用',
	[EMAIL_VERIFICATION_ERROR_CODE_MAP.emailInvalid]: '邮箱地址无效',
	[EMAIL_VERIFICATION_ERROR_CODE_MAP.emailUnavailable]:
		'邮箱域名无法接收邮件',
	[EMAIL_VERIFICATION_ERROR_CODE_MAP.policyRateLimited]: '发送频率受限',
	[EMAIL_VERIFICATION_ERROR_CODE_MAP.policyQuotaExceeded]: '发信额度已用尽',
	[EMAIL_VERIFICATION_ERROR_CODE_MAP.policyRejected]: '发信策略拒绝',
	[EMAIL_VERIFICATION_ERROR_CODE_MAP.quotaExceeded]: '发送次数已超出限制',
	[EMAIL_VERIFICATION_ERROR_CODE_MAP.reauthRequired]: '需要重新认证',
	[EMAIL_VERIFICATION_ERROR_CODE_MAP.recipientError]: '收件地址不可用',
	[EMAIL_VERIFICATION_ERROR_CODE_MAP.sendConfigurationError]:
		'发信配置或请求错误',
	[EMAIL_VERIFICATION_ERROR_CODE_MAP.sendInProgress]: '邮件仍在发送',
	[EMAIL_VERIFICATION_ERROR_CODE_MAP.sendTemporaryError]: '临时服务故障',
	[EMAIL_VERIFICATION_ERROR_CODE_MAP.sendUnknownError]: '发送结果未知',
	[EMAIL_VERIFICATION_ERROR_CODE_MAP.targetCooldown]: '目标邮箱发送冷却中',
};

const ADMIN_EMAIL_VERIFICATION_PROVIDER_ERROR_LABEL_MAP: Readonly<
	Record<string, string>
> = {
	AccountStatusAbnormal: '发信账号状态异常',
	'adapter-exception': '邮件适配器异常',
	'credential-unavailable': '发信凭据不可用',
	DailyQuotaExceeded: '日发信额度已用尽',
	EAI_AGAIN: '临时 DNS 故障',
	ECONNABORTED: '网络连接中断',
	ECONNREFUSED: '网络连接被拒绝',
	ECONNRESET: '网络连接被重置',
	ENETUNREACH: '网络不可达',
	ETIMEDOUT: '网络连接超时',
	Forbidden: '发信请求被拒绝',
	InternalError: '供应商内部错误',
	'invalid-account-name': '发信地址格式错误',
	'invalid-endpoint': '发信端点配置无效',
	'invalid-from-name': '发件人名称无效',
	'invalid-tag-name': '邮件标签格式错误',
	'InvalidAccessKeyId.Inactive': '发信凭据已停用',
	'InvalidAccessKeyId.NotFound': '发信凭据不存在',
	InvalidBody: '邮件内容无效',
	'InvalidFromAlias.Malformed': '发件人名称格式错误',
	'InvalidIP.NotFound': '发信 IP 未登记',
	'InvalidMailAddress.NotFound': '发信地址不存在',
	'InvalidMailAddressDomain.Malformed': '发信域名格式错误',
	'InvalidMailAddressSendType.Malformed': '发信地址类型错误',
	'InvalidMailAddressStatus.Malformed': '发信地址状态异常',
	InvalidParameter: '请求参数无效',
	InvalidParameterValue: '请求参数值无效',
	'InvalidReceiver.NotFound': '收件地址不存在',
	'InvalidReceiverName.Malformed': '收件地址格式错误',
	'InvalidReplyAddress.Malformed': '回信地址格式错误',
	'InvalidReplyAddressAlias.Malformed': '回信人名称格式错误',
	'InvalidSendMail.Spam': '邮件内容被策略拦截',
	InvalidSignature: '请求签名错误',
	'InvalidSubject.Malformed': '邮件主题格式错误',
	InvalidTimeStamp: '请求时间戳无效',
	InvalidToAddress: '收件地址无效',
	'InvalidToAddress.Spam': '收件地址被策略拦截',
	InvalidVersion: '接口版本无效',
	'malformed-response': '供应商响应格式错误',
	'missing-account-name': '未配置发信地址',
	MissingParameter: '请求缺少必要参数',
	MonthlyQuotaExceeded: '月发信额度已用尽',
	NoPermission: '无发信权限',
	ServiceUnavailable: '供应商服务暂不可用',
	Signature: '请求签名错误',
	SignatureDoesNotMatch: '请求签名不匹配',
	Throttling: '发信频率受限',
	'Throttling.User': '发信账号频率受限',
	UnauthorizedOperation: '无发信操作权限',
	'unsupported-mail-provider': '不支持的发信供应商',
};

export function getAdminEmailVerificationErrorLabel(errorCode: string | null) {
	if (errorCode === null) {
		return '—';
	}
	if (
		Object.hasOwn(
			ADMIN_EMAIL_VERIFICATION_APPLICATION_ERROR_LABEL_MAP,
			errorCode
		)
	) {
		return ADMIN_EMAIL_VERIFICATION_APPLICATION_ERROR_LABEL_MAP[
			errorCode as TEmailVerificationErrorCode
		];
	}
	if (
		Object.hasOwn(
			ADMIN_EMAIL_VERIFICATION_PROVIDER_ERROR_LABEL_MAP,
			errorCode
		)
	) {
		return ADMIN_EMAIL_VERIFICATION_PROVIDER_ERROR_LABEL_MAP[errorCode];
	}
	return '其他发信错误';
}

export function formatAdminEmailVerificationTimestamp(
	timestamp: number | null
) {
	return timestamp === null
		? '—'
		: new Date(timestamp).toLocaleString('zh-CN');
}

export function getAdminEmailVerificationSendTone(
	status: TEmailVerificationSendStatus
): 'danger' | 'success' | 'warning' {
	if (status === 'succeeded') {
		return 'success';
	}

	return status === 'pending' ? 'warning' : 'danger';
}
