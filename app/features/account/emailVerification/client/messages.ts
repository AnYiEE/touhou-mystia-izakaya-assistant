import { type TLocalizedMessageTable } from '@/shared/i18n/messages';

export type TEmailVerificationMessageKey =
	| 'emailVerification.accountPanel.cancelPending'
	| 'emailVerification.accountPanel.change'
	| 'emailVerification.accountPanel.currentEmail'
	| 'emailVerification.accountPanel.none'
	| 'emailVerification.accountPanel.passwordDescription'
	| 'emailVerification.accountPanel.pendingEmail'
	| 'emailVerification.accountPanel.pendingNotice'
	| 'emailVerification.accountPanel.remove'
	| 'emailVerification.accountPanel.removeConfirm'
	| 'emailVerification.accountPanel.resend'
	| 'emailVerification.accountPanel.resendCountdown'
	| 'emailVerification.accountPanel.send'
	| 'emailVerification.accountPanel.targetCooldownAction'
	| 'emailVerification.accountPanel.title'
	| 'emailVerification.confirm.action'
	| 'emailVerification.confirm.accountDisabledBodyPrefix'
	| 'emailVerification.confirm.accountDisabledTitle'
	| 'emailVerification.confirm.conflictBody'
	| 'emailVerification.confirm.conflictTitle'
	| 'emailVerification.confirm.email'
	| 'emailVerification.confirm.errorSubtitle'
	| 'emailVerification.confirm.featureUnavailableBody'
	| 'emailVerification.confirm.featureUnavailableTitle'
	| 'emailVerification.confirm.invalidBody'
	| 'emailVerification.confirm.invalidTitle'
	| 'emailVerification.confirm.retry'
	| 'emailVerification.confirm.safe'
	| 'emailVerification.confirm.subtitle'
	| 'emailVerification.confirm.successBody'
	| 'emailVerification.confirm.successTitle'
	| 'emailVerification.confirm.temporaryBody'
	| 'emailVerification.confirm.temporaryTitle'
	| 'emailVerification.confirm.title'
	| 'emailVerification.confirm.username'
	| 'emailVerification.confirm.usedBody'
	| 'emailVerification.confirm.usedTitle'
	| 'emailVerification.error.accountDisabled'
	| 'emailVerification.error.cooldown'
	| 'emailVerification.error.domainBlocked'
	| 'emailVerification.error.emailAlreadyVerified'
	| 'emailVerification.error.emailConflict'
	| 'emailVerification.error.emailInvalid'
	| 'emailVerification.error.emailUnavailable'
	| 'emailVerification.error.policyQuotaExceeded'
	| 'emailVerification.error.policyRateLimited'
	| 'emailVerification.error.policyRejected'
	| 'emailVerification.error.quota'
	| 'emailVerification.error.reauth'
	| 'emailVerification.error.recipient'
	| 'emailVerification.error.sendConfiguration'
	| 'emailVerification.error.sendInProgress'
	| 'emailVerification.error.sendTemporary'
	| 'emailVerification.error.sendUnknown'
	| 'emailVerification.error.targetCooldown'
	| 'emailVerification.error.unknown'
	| 'emailVerification.input.deliveryAddress'
	| 'emailVerification.input.description'
	| 'emailVerification.input.label'
	| 'emailVerification.input.placeholder'
	| 'emailVerification.offline.body'
	| 'emailVerification.offline.back'
	| 'emailVerification.offline.title'
	| 'emailVerification.reauth.button'
	| 'emailVerification.send.action'
	| 'emailVerification.send.changeEmail'
	| 'emailVerification.send.contact'
	| 'emailVerification.send.privacy'
	| 'emailVerification.send.reason'
	| 'emailVerification.send.reasonTitle'
	| 'emailVerification.send.resend'
	| 'emailVerification.send.subtitle'
	| 'emailVerification.send.title'
	| 'emailVerification.send.waitingTitle'
	| 'emailVerification.status.emailVerified'
	| 'emailVerification.status.unverified'
	| 'emailVerification.success.action'
	| 'emailVerification.success.body'
	| 'emailVerification.success.subtitle'
	| 'emailVerification.success.title';

const zhCN = {
	'emailVerification.accountPanel.cancelPending': '取消本次验证',
	'emailVerification.accountPanel.change': '更换邮箱',
	'emailVerification.accountPanel.currentEmail': '当前邮箱',
	'emailVerification.accountPanel.none': '无',
	'emailVerification.accountPanel.passwordDescription':
		'出于账号安全考虑，请输入当前密码',
	'emailVerification.accountPanel.pendingEmail': '待验证的邮箱',
	'emailVerification.accountPanel.pendingNotice':
		'请前往该邮箱查收验证邮件，并完成验证。',
	'emailVerification.accountPanel.remove': '移除邮箱',
	'emailVerification.accountPanel.removeConfirm': '确认移除邮箱',
	'emailVerification.accountPanel.resend': '重新发送验证邮件',
	'emailVerification.accountPanel.resendCountdown': '{seconds}秒后可重新发送',
	'emailVerification.accountPanel.send': '发送验证邮件',
	'emailVerification.accountPanel.targetCooldownAction':
		'重新发送（{seconds}秒后）',
	'emailVerification.accountPanel.title': '邮箱验证',
	'emailVerification.confirm.accountDisabledBodyPrefix':
		'该账号当前不可用，无法完成邮箱验证。请',
	'emailVerification.confirm.accountDisabledTitle': '账号不可用',
	'emailVerification.confirm.action': '完成邮箱验证',
	'emailVerification.confirm.conflictBody':
		'该邮箱无法用于完成验证，请返回账号设置后更换邮箱。',
	'emailVerification.confirm.conflictTitle': '无法使用该邮箱',
	'emailVerification.confirm.email': '待验证的邮箱',
	'emailVerification.confirm.errorSubtitle': '无法继续当前邮箱验证',
	'emailVerification.confirm.featureUnavailableBody':
		'当前部署未启用账号邮箱验证功能。',
	'emailVerification.confirm.featureUnavailableTitle': '账号功能不可用',
	'emailVerification.confirm.invalidBody':
		'该验证链接无效、已被替换，或该账号已被删除。',
	'emailVerification.confirm.invalidTitle': '无法验证此邮箱',
	'emailVerification.confirm.retry': '重试',
	'emailVerification.confirm.safe':
		'如果不是您发起的验证，请关闭此页面，账号不会发生变化。',
	'emailVerification.confirm.subtitle': '请确认以下账号信息',
	'emailVerification.confirm.successBody': '现在可以关闭此页面',
	'emailVerification.confirm.successTitle': '邮箱验证成功',
	'emailVerification.confirm.temporaryBody':
		'暂时无法读取验证结果，请稍后重试。',
	'emailVerification.confirm.temporaryTitle': '暂时无法完成验证',
	'emailVerification.confirm.title': '验证您的邮箱',
	'emailVerification.confirm.usedBody': '该邮箱已完成验证，无需再次操作。',
	'emailVerification.confirm.usedTitle': '该邮箱已完成验证',
	'emailVerification.confirm.username': '用户名',
	'emailVerification.error.accountDisabled':
		'该账号当前不可用，无法验证邮箱，请联系维护者',
	'emailVerification.error.cooldown':
		'发送验证邮件过于频繁，请{seconds}秒后重试',
	'emailVerification.error.domainBlocked':
		'暂不支持该邮箱域名，请更换其他域名的邮箱',
	'emailVerification.error.emailAlreadyVerified':
		'该邮箱已绑定到当前账号，无需重复验证',
	'emailVerification.error.emailConflict':
		'该邮箱无法用于当前账号，请更换邮箱',
	'emailVerification.error.emailInvalid': '请输入有效的邮箱地址',
	'emailVerification.error.emailUnavailable':
		'该邮箱域名无法接收验证邮件，请更换邮箱',
	'emailVerification.error.policyQuotaExceeded':
		'邮件发送额度已用尽，请联系维护者',
	'emailVerification.error.policyRateLimited':
		'邮件发送受限，请{seconds}秒后重试',
	'emailVerification.error.policyRejected':
		'邮件发送被服务商拒绝，请联系维护者',
	'emailVerification.error.quota': '近期发送验证邮件次数过多，请稍后重试',
	'emailVerification.error.reauth':
		'出于账号安全考虑，请先重新验证当前登录方式',
	'emailVerification.error.recipient':
		'该邮箱无法接收验证邮件，请检查邮箱地址或更换邮箱',
	'emailVerification.error.sendConfiguration':
		'邮件服务配置异常，请联系维护者',
	'emailVerification.error.sendInProgress': '验证邮件正在发送，请稍候',
	'emailVerification.error.sendTemporary':
		'暂时无法确认验证邮件是否已发送。请先检查收件箱。如未收到，请稍后重试或联系维护者',
	'emailVerification.error.sendUnknown':
		'暂时无法确认验证邮件是否已发送。请先检查收件箱。如仍未收到，请联系维护者',
	'emailVerification.error.targetCooldown':
		'该邮箱近期已收到验证邮件，请{seconds}秒后重试，或更换邮箱',
	'emailVerification.error.unknown': '操作未能完成，请稍后重试',
	'emailVerification.input.deliveryAddress':
		'已识别邮箱别名，验证邮件将发送至{email}',
	'emailVerification.input.description': '请填写可正常接收邮件的邮箱',
	'emailVerification.input.label': '邮箱地址',
	'emailVerification.input.placeholder': 'name@example.com',
	'emailVerification.offline.back': '返回首页',
	'emailVerification.offline.body': '离线版不提供邮箱验证功能',
	'emailVerification.offline.title': '账号功能不可用',
	'emailVerification.reauth.button': '使用通行密钥验证',
	'emailVerification.send.action': '发送验证邮件',
	'emailVerification.send.changeEmail': '更换邮箱',
	'emailVerification.send.contact': '如果仍未收到验证邮件，请',
	'emailVerification.send.privacy':
		'您的邮箱不会公开显示，也不会通过账号授权提供给外部应用。',
	'emailVerification.send.reason':
		'为了防止自动注册和滥用，保护账号安全，请先验证您的邮箱。',
	'emailVerification.send.reasonTitle': '为什么需要验证',
	'emailVerification.send.resend': '重新发送验证邮件',
	'emailVerification.send.subtitle': '完成验证后即可继续使用{shortName}',
	'emailVerification.send.title': '请验证您的邮箱',
	'emailVerification.send.waitingTitle': '验证邮件已发送',
	'emailVerification.status.emailVerified': '已验证',
	'emailVerification.status.unverified': '未验证',
	'emailVerification.success.action': '继续使用{shortName}',
	'emailVerification.success.body': '邮箱验证已完成，账号功能现已恢复。',
	'emailVerification.success.subtitle': '邮箱验证已完成',
	'emailVerification.success.title': '邮箱验证成功',
} as const;

export const emailVerificationMessages = {
	en: {
		'emailVerification.accountPanel.cancelPending':
			'Cancel this verification',
		'emailVerification.accountPanel.change': 'Change email',
		'emailVerification.accountPanel.currentEmail': 'Current email',
		'emailVerification.accountPanel.none': 'None',
		'emailVerification.accountPanel.passwordDescription':
			'For account security, enter your current password',
		'emailVerification.accountPanel.pendingEmail':
			'Email pending verification',
		'emailVerification.accountPanel.pendingNotice':
			'Open the verification email sent to this address to finish verification.',
		'emailVerification.accountPanel.remove': 'Remove email',
		'emailVerification.accountPanel.removeConfirm': 'Remove email',
		'emailVerification.accountPanel.resend': 'Resend verification email',
		'emailVerification.accountPanel.resendCountdown':
			'Resend in {seconds}s',
		'emailVerification.accountPanel.send': 'Send verification email',
		'emailVerification.accountPanel.targetCooldownAction':
			'Resend ({seconds}s)',
		'emailVerification.accountPanel.title': 'Email verification',
		'emailVerification.confirm.accountDisabledBodyPrefix':
			'This account is unavailable, so the email cannot be verified. Please ',
		'emailVerification.confirm.accountDisabledTitle': 'Account unavailable',
		'emailVerification.confirm.action': 'Verify email',
		'emailVerification.confirm.conflictBody':
			'This email address cannot be used to complete verification. Return to your account settings and use a different email address.',
		'emailVerification.confirm.conflictTitle': 'Email unavailable',
		'emailVerification.confirm.email': 'Email pending verification',
		'emailVerification.confirm.errorSubtitle':
			'Unable to continue email verification',
		'emailVerification.confirm.featureUnavailableBody':
			'Account email verification is unavailable in this deployment.',
		'emailVerification.confirm.featureUnavailableTitle':
			'Account features unavailable',
		'emailVerification.confirm.invalidBody':
			'This verification link is invalid, has been replaced, or belongs to a deleted account.',
		'emailVerification.confirm.invalidTitle': 'Unable to verify this email',
		'emailVerification.confirm.retry': 'Try again',
		'emailVerification.confirm.safe':
			'If you did not request this verification, close this page. Your account will not be changed.',
		'emailVerification.confirm.subtitle':
			'Confirm the account details below',
		'emailVerification.confirm.successBody': 'You can close this page now',
		'emailVerification.confirm.successTitle': 'Email verified',
		'emailVerification.confirm.temporaryBody':
			'The verification result could not be read. Try again later.',
		'emailVerification.confirm.temporaryTitle':
			'Unable to complete verification right now',
		'emailVerification.confirm.title': 'Verify your email',
		'emailVerification.confirm.usedBody':
			'This email has already been verified. No further action is needed.',
		'emailVerification.confirm.usedTitle': 'This email is already verified',
		'emailVerification.confirm.username': 'Username',
		'emailVerification.error.accountDisabled':
			'This account is unavailable, so its email cannot be verified. Contact the maintainer',
		'emailVerification.error.cooldown':
			'Please wait {seconds} seconds before sending again',
		'emailVerification.error.domainBlocked':
			'This email domain is not supported. Use an address with a different domain',
		'emailVerification.error.emailAlreadyVerified':
			'This email is already bound to your account and does not need to be verified again',
		'emailVerification.error.emailConflict':
			'This email address cannot be used for your account. Use a different email address',
		'emailVerification.error.emailInvalid': 'Enter a valid email address',
		'emailVerification.error.emailUnavailable':
			'This email domain cannot receive verification messages. Use a different email address',
		'emailVerification.error.policyQuotaExceeded':
			'The mail sending quota has been exhausted. Contact the maintainer',
		'emailVerification.error.policyRateLimited':
			'Email sending is rate limited. Try again in {seconds} seconds',
		'emailVerification.error.policyRejected':
			'The mail provider rejected this delivery. Contact the maintainer',
		'emailVerification.error.quota':
			'You have sent too many verification emails recently. Try again later',
		'emailVerification.error.reauth':
			'For account security, please verify your current sign-in method first',
		'emailVerification.error.recipient':
			'This email address cannot receive verification messages. Check the address or use another one',
		'emailVerification.error.sendConfiguration':
			'Email delivery is unavailable because the mail service is not configured correctly. Contact the maintainer',
		'emailVerification.error.sendInProgress':
			'The verification email is being sent. Please wait',
		'emailVerification.error.sendTemporary':
			'Email delivery could not be confirmed. Check your inbox first; if it is not there, try again later or contact the maintainer',
		'emailVerification.error.sendUnknown':
			'Email delivery could not be confirmed. Check your inbox first; if it is still missing, contact the maintainer',
		'emailVerification.error.targetCooldown':
			'This email recently received a verification message. Try again in {seconds} seconds, or use another email.',
		'emailVerification.error.unknown':
			'The request could not be completed. Try again later',
		'emailVerification.input.deliveryAddress':
			'We’ll send the verification email to the base address {email}.',
		'emailVerification.input.description':
			'Use an email address that can receive messages',
		'emailVerification.input.label': 'Email address',
		'emailVerification.input.placeholder': 'name@example.com',
		'emailVerification.offline.back': 'Back to home',
		'emailVerification.offline.body':
			'Account email verification is unavailable in the offline edition',
		'emailVerification.offline.title': 'Account features unavailable',
		'emailVerification.reauth.button': 'Verify with a passkey',
		'emailVerification.send.action': 'Send verification email',
		'emailVerification.send.changeEmail': 'Change email',
		'emailVerification.send.contact':
			'If the verification email is still missing, please ',
		'emailVerification.send.privacy':
			'Your email address will not be shown publicly or provided to external applications through account authorization.',
		'emailVerification.send.reason':
			'To prevent automated registration and abuse and to help protect accounts, please verify your email.',
		'emailVerification.send.reasonTitle': 'Why verification is required',
		'emailVerification.send.resend': 'Resend verification email',
		'emailVerification.send.subtitle':
			'Complete verification to continue using {shortName}',
		'emailVerification.send.title': 'Verify your email',
		'emailVerification.send.waitingTitle': 'Verification email sent',
		'emailVerification.status.emailVerified': 'Verified',
		'emailVerification.status.unverified': 'Unverified',
		'emailVerification.success.action': 'Continue to {shortName}',
		'emailVerification.success.body':
			'Email verification is complete. Account features are available again.',
		'emailVerification.success.subtitle': 'Email verification is complete',
		'emailVerification.success.title': 'Email verified',
	},
	ja: {
		'emailVerification.accountPanel.cancelPending':
			'今回の認証をキャンセル',
		'emailVerification.accountPanel.change': 'メールアドレスを変更',
		'emailVerification.accountPanel.currentEmail': '登録済みメールアドレス',
		'emailVerification.accountPanel.none': 'なし',
		'emailVerification.accountPanel.passwordDescription':
			'アカウントの安全のため、現在のパスワードを入力してください',
		'emailVerification.accountPanel.pendingEmail':
			'認証待ちのメールアドレス',
		'emailVerification.accountPanel.pendingNotice':
			'このメールアドレスに届いた認証メールを開き、認証を完了してください。',
		'emailVerification.accountPanel.remove': 'メールアドレスを削除',
		'emailVerification.accountPanel.removeConfirm': 'メールアドレスを削除',
		'emailVerification.accountPanel.resend': '認証メールを再送',
		'emailVerification.accountPanel.resendCountdown': '{seconds}秒後に再送',
		'emailVerification.accountPanel.send': '認証メールを送信',
		'emailVerification.accountPanel.targetCooldownAction':
			'再送（{seconds}秒後）',
		'emailVerification.accountPanel.title': 'メールアドレス認証',
		'emailVerification.confirm.accountDisabledBodyPrefix':
			'このアカウントは現在利用できないため、メールアドレスを認証できません。',
		'emailVerification.confirm.accountDisabledTitle':
			'アカウントを利用できません',
		'emailVerification.confirm.action': '認証を完了',
		'emailVerification.confirm.conflictBody':
			'このメールアドレスは認証の完了に使用できません。アカウント設定に戻り、別のメールアドレスを使用してください。',
		'emailVerification.confirm.conflictTitle':
			'このメールアドレスは使用できません',
		'emailVerification.confirm.email': '認証待ちのメールアドレス',
		'emailVerification.confirm.errorSubtitle':
			'メールアドレスの認証を続行できません',
		'emailVerification.confirm.featureUnavailableBody':
			'このデプロイではアカウントのメールアドレス認証を利用できません。',
		'emailVerification.confirm.featureUnavailableTitle':
			'アカウント機能を利用できません',
		'emailVerification.confirm.invalidBody':
			'この認証リンクは無効か、新しいリンクに置き換えられたか、削除済みのアカウントのものです。',
		'emailVerification.confirm.invalidTitle':
			'このメールアドレスを認証できません',
		'emailVerification.confirm.retry': '再試行',
		'emailVerification.confirm.safe':
			'この認証に心当たりがない場合は、このページを閉じてください。アカウントは変更されません。',
		'emailVerification.confirm.subtitle':
			'以下のアカウント情報を確認してください',
		'emailVerification.confirm.successBody':
			'このページは閉じてもかまいません',
		'emailVerification.confirm.successTitle':
			'メールアドレスの認証が完了しました',
		'emailVerification.confirm.temporaryBody':
			'認証結果を取得できませんでした。しばらくしてから再試行してください。',
		'emailVerification.confirm.temporaryTitle': '現在認証を完了できません',
		'emailVerification.confirm.title': 'メールアドレスを認証',
		'emailVerification.confirm.usedBody':
			'このメールアドレスは認証済みです。追加の操作は必要ありません。',
		'emailVerification.confirm.usedTitle':
			'このメールアドレスは認証済みです',
		'emailVerification.confirm.username': 'ユーザー名',
		'emailVerification.error.accountDisabled':
			'このアカウントは現在利用できないため、メールアドレスを認証できません。メンテナーに連絡してください',
		'emailVerification.error.cooldown':
			'送信頻度が高すぎます。{seconds}秒後にもう一度お試しください',
		'emailVerification.error.domainBlocked':
			'このドメインは利用できません。別のドメインのメールアドレスを入力してください',
		'emailVerification.error.emailAlreadyVerified':
			'このメールアドレスは現在のアカウントに登録済みです。再認証は不要です',
		'emailVerification.error.emailConflict':
			'このメールアドレスは現在のアカウントでは使用できません。別のメールアドレスを使用してください',
		'emailVerification.error.emailInvalid':
			'有効なメールアドレスを入力してください',
		'emailVerification.error.emailUnavailable':
			'このメールアドレスのドメインは認証メールを受信できません。別のメールアドレスを使用してください',
		'emailVerification.error.policyQuotaExceeded':
			'メール送信の利用上限に達しています。メンテナーに連絡してください',
		'emailVerification.error.policyRateLimited':
			'メール送信が制限されています。{seconds}秒後にもう一度お試しください',
		'emailVerification.error.policyRejected':
			'メール送信はメールサービスによって拒否されました。メンテナーに連絡してください',
		'emailVerification.error.quota':
			'最近の送信回数が上限に達しています。しばらくしてから再試行してください',
		'emailVerification.error.reauth':
			'アカウントの安全のため、現在のログイン方法を再確認してください',
		'emailVerification.error.recipient':
			'このメールアドレスでは認証メールを受信できません。アドレスを確認するか、別のメールアドレスを使用してください',
		'emailVerification.error.sendConfiguration':
			'メールサービスの設定に問題があるため、認証メールを送信できません。メンテナーに連絡してください',
		'emailVerification.error.sendInProgress':
			'認証メールを送信中です。しばらくお待ちください',
		'emailVerification.error.sendTemporary':
			'認証メールを送信できたか確認できませんでした。まず受信トレイを確認し、届いていない場合はしばらくしてから再試行するか、メンテナーに連絡してください',
		'emailVerification.error.sendUnknown':
			'認証メールを送信できたか確認できませんでした。まず受信トレイを確認し、届いていない場合はメンテナーに連絡してください',
		'emailVerification.error.targetCooldown':
			'このメールアドレスには最近認証メールを送信しています。{seconds}秒後にもう一度お試しください。別のメールアドレスを利用することもできます',
		'emailVerification.error.unknown':
			'操作を完了できませんでした。しばらくしてから再試行してください',
		'emailVerification.input.deliveryAddress':
			'確認メールは元のアドレス（{email}）に送信されます。',
		'emailVerification.input.description':
			'メールを受信できるアドレスを入力してください',
		'emailVerification.input.label': 'メールアドレス',
		'emailVerification.input.placeholder': 'name@example.com',
		'emailVerification.offline.back': 'ホームに戻る',
		'emailVerification.offline.body':
			'オフライン版ではアカウントのメールアドレス認証を利用できません',
		'emailVerification.offline.title': 'アカウント機能を利用できません',
		'emailVerification.reauth.button': 'パスキーで確認',
		'emailVerification.send.action': '認証メールを送信',
		'emailVerification.send.changeEmail': 'メールアドレスを変更',
		'emailVerification.send.contact': '認証メールが届かない場合は、',
		'emailVerification.send.privacy':
			'メールアドレスは公開表示されず、アカウント認可を通じて外部アプリに提供されることもありません。',
		'emailVerification.send.reason':
			'自動登録や不正利用を防ぎ、アカウントを保護するため、メールアドレスの認証にご協力ください。',
		'emailVerification.send.reasonTitle': '認証が必要な理由',
		'emailVerification.send.resend': '認証メールを再送',
		'emailVerification.send.subtitle':
			'認証を完了すると{shortName}を引き続き利用できます',
		'emailVerification.send.title': 'メールアドレスを認証してください',
		'emailVerification.send.waitingTitle': '認証メールを送信しました',
		'emailVerification.status.emailVerified': '認証済み',
		'emailVerification.status.unverified': '未認証',
		'emailVerification.success.action': '{shortName}を使い続ける',
		'emailVerification.success.body':
			'メールアドレスの認証が完了しました。アカウント機能を再び利用できます。',
		'emailVerification.success.subtitle':
			'メールアドレスの認証が完了しました',
		'emailVerification.success.title': 'メールアドレスの認証が完了しました',
	},
	ko: {
		'emailVerification.accountPanel.cancelPending': '이번 인증 취소',
		'emailVerification.accountPanel.change': '이메일 변경',
		'emailVerification.accountPanel.currentEmail': '등록된 이메일',
		'emailVerification.accountPanel.none': '없음',
		'emailVerification.accountPanel.passwordDescription':
			'계정 보안을 위해 현재 비밀번호를 입력하세요',
		'emailVerification.accountPanel.pendingEmail': '인증 대기 중인 이메일',
		'emailVerification.accountPanel.pendingNotice':
			'이 이메일 주소로 받은 인증 메일을 열어 인증을 완료하세요.',
		'emailVerification.accountPanel.remove': '이메일 제거',
		'emailVerification.accountPanel.removeConfirm': '이메일 제거',
		'emailVerification.accountPanel.resend': '인증 이메일 다시 보내기',
		'emailVerification.accountPanel.resendCountdown':
			'{seconds}초 후 다시 보내기',
		'emailVerification.accountPanel.send': '인증 이메일 보내기',
		'emailVerification.accountPanel.targetCooldownAction':
			'다시 보내기 ({seconds}초 후)',
		'emailVerification.accountPanel.title': '이메일 인증',
		'emailVerification.confirm.accountDisabledBodyPrefix':
			'이 계정은 현재 사용할 수 없어 이메일을 인증할 수 없습니다.',
		'emailVerification.confirm.accountDisabledTitle':
			'계정을 사용할 수 없음',
		'emailVerification.confirm.action': '이메일 인증하기',
		'emailVerification.confirm.conflictBody':
			'현재 이메일 주소로는 인증을 완료할 수 없습니다. 계정 설정으로 돌아가 다른 이메일 주소를 사용하세요.',
		'emailVerification.confirm.conflictTitle':
			'이 이메일 주소를 사용할 수 없음',
		'emailVerification.confirm.email': '인증 대기 중인 이메일',
		'emailVerification.confirm.errorSubtitle':
			'이메일 인증을 계속할 수 없습니다',
		'emailVerification.confirm.featureUnavailableBody':
			'이 배포에서는 계정 이메일 인증을 사용할 수 없습니다.',
		'emailVerification.confirm.featureUnavailableTitle':
			'계정 기능을 사용할 수 없음',
		'emailVerification.confirm.invalidBody':
			'이 인증 링크가 유효하지 않거나, 새 링크로 교체되었거나, 삭제된 계정의 링크입니다.',
		'emailVerification.confirm.invalidTitle':
			'이 이메일을 인증할 수 없습니다',
		'emailVerification.confirm.retry': '다시 시도',
		'emailVerification.confirm.safe':
			'본인이 요청하지 않았다면 이 페이지를 닫으세요. 계정은 변경되지 않습니다.',
		'emailVerification.confirm.subtitle': '아래 계정 정보를 확인하세요',
		'emailVerification.confirm.successBody':
			'이제 이 페이지를 닫아도 됩니다',
		'emailVerification.confirm.successTitle': '이메일 인증 완료',
		'emailVerification.confirm.temporaryBody':
			'인증 결과를 확인할 수 없습니다. 잠시 후 다시 시도하세요.',
		'emailVerification.confirm.temporaryTitle':
			'현재 인증을 완료할 수 없습니다',
		'emailVerification.confirm.title': '이메일 인증',
		'emailVerification.confirm.usedBody':
			'이 이메일은 이미 인증되었습니다. 추가 작업이 필요하지 않습니다.',
		'emailVerification.confirm.usedTitle': '이미 인증된 이메일입니다',
		'emailVerification.confirm.username': '사용자 이름',
		'emailVerification.error.accountDisabled':
			'이 계정은 현재 사용할 수 없어 이메일을 인증할 수 없습니다. 메인테이너에게 문의하세요',
		'emailVerification.error.cooldown':
			'시도가 너무 많습니다. {seconds}초 후 다시 시도하세요',
		'emailVerification.error.domainBlocked':
			'이 도메인은 사용할 수 없습니다. 다른 도메인의 이메일 주소를 입력하세요',
		'emailVerification.error.emailAlreadyVerified':
			'이 이메일은 현재 계정에 이미 연결되어 있으며 다시 인증할 필요가 없습니다',
		'emailVerification.error.emailConflict':
			'현재 계정에는 이 이메일 주소를 사용할 수 없습니다. 다른 이메일 주소를 사용하세요',
		'emailVerification.error.emailInvalid':
			'올바른 이메일 주소를 입력하세요',
		'emailVerification.error.emailUnavailable':
			'이 이메일의 도메인은 인증 메일을 받을 수 없습니다. 다른 이메일 주소를 사용하세요',
		'emailVerification.error.policyQuotaExceeded':
			'이메일 발송 한도에 도달했습니다. 메인테이너에게 문의하세요',
		'emailVerification.error.policyRateLimited':
			'이메일 발송이 제한되었습니다. {seconds}초 후 다시 시도하세요',
		'emailVerification.error.policyRejected':
			'이메일 서비스에서 발송을 거부했습니다. 메인테이너에게 문의하세요',
		'emailVerification.error.quota':
			'최근 이메일 발송 횟수가 너무 많습니다. 잠시 후 다시 시도하세요',
		'emailVerification.error.reauth':
			'계정 보안을 위해 현재 로그인 방법을 먼저 다시 확인하세요',
		'emailVerification.error.recipient':
			'이 이메일 주소로는 인증 메일을 받을 수 없습니다. 주소를 확인하거나 다른 이메일 주소를 사용하세요',
		'emailVerification.error.sendConfiguration':
			'이메일 서비스 설정에 문제가 있어 인증 메일을 보낼 수 없습니다. 메인테이너에게 문의하세요',
		'emailVerification.error.sendInProgress':
			'인증 이메일을 보내는 중입니다. 잠시 기다리세요',
		'emailVerification.error.sendTemporary':
			'인증 이메일 발송 여부를 확인할 수 없습니다. 먼저 받은편지함을 확인하고, 메일이 없다면 잠시 후 다시 시도하거나 메인테이너에게 문의하세요',
		'emailVerification.error.sendUnknown':
			'인증 이메일 발송 여부를 확인할 수 없습니다. 먼저 받은편지함을 확인하고, 메일이 없다면 메인테이너에게 문의하세요',
		'emailVerification.error.targetCooldown':
			'이 이메일 주소로 최근 인증 메일을 보냈습니다. {seconds}초 후 다시 시도하거나 다른 이메일을 사용할 수 있습니다.',
		'emailVerification.error.unknown':
			'작업을 완료하지 못했습니다. 잠시 후 다시 시도하세요',
		'emailVerification.input.deliveryAddress':
			'인증 메일은 기본 주소 {email}(으)로 발송됩니다.',
		'emailVerification.input.description':
			'메일을 받을 수 있는 이메일 주소를 입력하세요',
		'emailVerification.input.label': '이메일 주소',
		'emailVerification.input.placeholder': 'name@example.com',
		'emailVerification.offline.back': '홈으로 돌아가기',
		'emailVerification.offline.body':
			'오프라인 버전에서는 계정 이메일 인증을 사용할 수 없습니다',
		'emailVerification.offline.title': '계정 기능을 사용할 수 없음',
		'emailVerification.reauth.button': '패스키로 확인',
		'emailVerification.send.action': '인증 이메일 보내기',
		'emailVerification.send.changeEmail': '이메일 변경',
		'emailVerification.send.contact': '인증 메일을 받지 못했다면 ',
		'emailVerification.send.privacy':
			'이메일 주소는 공개되지 않으며 계정 권한 부여를 통해 외부 앱에 제공되지 않습니다.',
		'emailVerification.send.reason':
			'자동 가입과 악용을 방지하고 계정을 보호하기 위해 이메일 인증을 완료해 주세요.',
		'emailVerification.send.reasonTitle': '인증이 필요한 이유',
		'emailVerification.send.resend': '인증 이메일 다시 보내기',
		'emailVerification.send.subtitle':
			'{shortName}에서 계속하려면 인증을 완료하세요',
		'emailVerification.send.title': '이메일을 인증하세요',
		'emailVerification.send.waitingTitle': '인증 이메일을 보냈습니다',
		'emailVerification.status.emailVerified': '인증 완료',
		'emailVerification.status.unverified': '미인증',
		'emailVerification.success.action': '{shortName} 계속하기',
		'emailVerification.success.body':
			'이메일 인증이 완료되었습니다. 계정 기능을 다시 사용할 수 있습니다.',
		'emailVerification.success.subtitle': '이메일 인증이 완료되었습니다',
		'emailVerification.success.title': '이메일 인증 완료',
	},
	'zh-CN': zhCN,
	'zh-TW': {
		'emailVerification.accountPanel.cancelPending': '取消本次驗證',
		'emailVerification.accountPanel.change': '更換電子郵件',
		'emailVerification.accountPanel.currentEmail': '目前綁定的電子郵件',
		'emailVerification.accountPanel.none': '無',
		'emailVerification.accountPanel.passwordDescription':
			'基於帳號安全考量，請輸入目前密碼',
		'emailVerification.accountPanel.pendingEmail': '待驗證的電子郵件',
		'emailVerification.accountPanel.pendingNotice':
			'請至該信箱查收驗證郵件，並完成驗證。',
		'emailVerification.accountPanel.remove': '移除電子郵件',
		'emailVerification.accountPanel.removeConfirm': '確認移除電子郵件',
		'emailVerification.accountPanel.resend': '重新傳送驗證郵件',
		'emailVerification.accountPanel.resendCountdown':
			'{seconds}秒後可重新傳送',
		'emailVerification.accountPanel.send': '傳送驗證郵件',
		'emailVerification.accountPanel.targetCooldownAction':
			'重新傳送（{seconds}秒後）',
		'emailVerification.accountPanel.title': '電子郵件驗證',
		'emailVerification.confirm.accountDisabledBodyPrefix':
			'此帳號目前無法使用，因此無法完成電子郵件驗證。',
		'emailVerification.confirm.accountDisabledTitle': '帳號無法使用',
		'emailVerification.confirm.action': '完成電子郵件驗證',
		'emailVerification.confirm.conflictBody':
			'此電子郵件無法用於完成驗證，請返回帳號設定後更換電子郵件。',
		'emailVerification.confirm.conflictTitle': '無法使用此電子郵件',
		'emailVerification.confirm.email': '待驗證的電子郵件',
		'emailVerification.confirm.errorSubtitle': '無法繼續目前電子郵件驗證',
		'emailVerification.confirm.featureUnavailableBody':
			'目前部署未啟用帳號電子郵件驗證功能。',
		'emailVerification.confirm.featureUnavailableTitle': '帳號功能無法使用',
		'emailVerification.confirm.invalidBody':
			'此驗證連結無效、已被取代，或該帳號已被刪除。',
		'emailVerification.confirm.invalidTitle': '無法驗證此電子郵件',
		'emailVerification.confirm.retry': '重試',
		'emailVerification.confirm.safe':
			'如果不是您發起的驗證，請關閉此頁面，帳號不會發生變化。',
		'emailVerification.confirm.subtitle': '請確認以下帳號資訊',
		'emailVerification.confirm.successBody': '現在可以關閉此頁面',
		'emailVerification.confirm.successTitle': '電子郵件驗證成功',
		'emailVerification.confirm.temporaryBody':
			'暫時無法讀取驗證結果，請稍後重試。',
		'emailVerification.confirm.temporaryTitle': '暫時無法完成驗證',
		'emailVerification.confirm.title': '驗證您的電子郵件',
		'emailVerification.confirm.usedBody':
			'此電子郵件已完成驗證，無需再次操作。',
		'emailVerification.confirm.usedTitle': '此電子郵件已完成驗證',
		'emailVerification.confirm.username': '使用者名稱',
		'emailVerification.error.accountDisabled':
			'此帳號目前無法使用，無法完成電子郵件驗證，請聯絡維護者',
		'emailVerification.error.cooldown':
			'傳送驗證郵件過於頻繁，請{seconds}秒後重試',
		'emailVerification.error.domainBlocked':
			'不支援此電子郵件網域，請改用其他網域的電子郵件地址',
		'emailVerification.error.emailAlreadyVerified':
			'此電子郵件已綁定到目前帳號，無需重複驗證',
		'emailVerification.error.emailConflict':
			'此電子郵件無法用於目前帳號，請更換電子郵件',
		'emailVerification.error.emailInvalid': '請輸入有效的電子郵件地址',
		'emailVerification.error.emailUnavailable':
			'此電子郵件網域無法接收驗證郵件，請更換電子郵件',
		'emailVerification.error.policyQuotaExceeded':
			'電子郵件傳送額度已用盡，請聯絡維護者',
		'emailVerification.error.policyRateLimited':
			'電子郵件傳送受限，請{seconds}秒後重試',
		'emailVerification.error.policyRejected':
			'電子郵件傳送被服務商拒絕，請聯絡維護者',
		'emailVerification.error.quota': '近期傳送驗證郵件次數過多，請稍後重試',
		'emailVerification.error.reauth':
			'基於帳號安全考量，請先重新驗證目前的登入方式',
		'emailVerification.error.recipient':
			'此電子郵件無法接收驗證郵件，請檢查電子郵件地址或更換電子郵件',
		'emailVerification.error.sendConfiguration':
			'電子郵件服務設定異常，請聯絡維護者',
		'emailVerification.error.sendInProgress': '正在傳送驗證郵件，請稍候',
		'emailVerification.error.sendTemporary':
			'暫時無法確認驗證郵件是否已傳送。請先檢查收件匣；若未收到，請稍後重試或聯絡維護者',
		'emailVerification.error.sendUnknown':
			'暫時無法確認驗證郵件是否已傳送。請先檢查收件匣；若仍未收到，請聯絡維護者',
		'emailVerification.error.targetCooldown':
			'此電子郵件近期已收到驗證郵件，請{seconds}秒後重試，或更換電子郵件',
		'emailVerification.error.unknown': '操作未能完成，請稍後重試',
		'emailVerification.input.deliveryAddress':
			'已辨識電子郵件別名，驗證郵件將寄至{email}',
		'emailVerification.input.description': '請填寫可正常接收郵件的電子郵件',
		'emailVerification.input.label': '電子郵件地址',
		'emailVerification.input.placeholder': 'name@example.com',
		'emailVerification.offline.back': '返回首頁',
		'emailVerification.offline.body': '離線版不提供帳號電子郵件驗證功能',
		'emailVerification.offline.title': '帳號功能無法使用',
		'emailVerification.reauth.button': '使用通行金鑰驗證',
		'emailVerification.send.action': '傳送驗證郵件',
		'emailVerification.send.changeEmail': '更換電子郵件',
		'emailVerification.send.contact': '如果仍未收到驗證郵件，請',
		'emailVerification.send.privacy':
			'您的電子郵件不會公開顯示，也不會透過帳號授權提供給外部應用程式。',
		'emailVerification.send.reason':
			'為了防止自動註冊和濫用，保護帳號安全，請先驗證您的電子郵件。',
		'emailVerification.send.reasonTitle': '為什麼需要驗證',
		'emailVerification.send.resend': '重新傳送驗證郵件',
		'emailVerification.send.subtitle': '完成驗證後即可繼續使用{shortName}',
		'emailVerification.send.title': '請驗證您的電子郵件',
		'emailVerification.send.waitingTitle': '驗證郵件已傳送',
		'emailVerification.status.emailVerified': '已驗證',
		'emailVerification.status.unverified': '未驗證',
		'emailVerification.success.action': '繼續使用{shortName}',
		'emailVerification.success.body':
			'電子郵件驗證已完成，帳號功能現已恢復。',
		'emailVerification.success.subtitle': '電子郵件驗證已完成',
		'emailVerification.success.title': '電子郵件驗證成功',
	},
} as const satisfies TLocalizedMessageTable<TEmailVerificationMessageKey>;
