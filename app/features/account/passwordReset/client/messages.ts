import { type TLocalizedMessageTable } from '@/shared/i18n/messages';

const zhCN = {
	'passwordReset.confirm.action': '更新密码',
	'passwordReset.confirm.confirmPassword': '确认新密码',
	'passwordReset.confirm.email': '已完成验证的邮箱地址',
	'passwordReset.confirm.newPassword': '新密码',
	'passwordReset.confirm.passwordMismatch': '两次输入的密码不一致',
	'passwordReset.confirm.samePassword': '新密码不能与当前密码相同',
	'passwordReset.confirm.subtitle': '请为账号设置新密码',
	'passwordReset.confirm.title': '设置新密码',
	'passwordReset.confirm.unknownError': '暂时无法更新密码，请稍后重试',
	'passwordReset.request.action': '发送重置邮件',
	'passwordReset.request.identifierLabel': '用户名或已完成验证的邮箱地址',
	'passwordReset.request.identifierPlaceholder': 'name@example.com',
	'passwordReset.request.sentBody':
		'如果账号已设置密码，并且绑定的邮箱已完成验证，密码重置邮件将发送至该邮箱。',
	'passwordReset.request.sentTitle': '请检查邮箱',
	'passwordReset.request.subtitle': '请输入要找回密码的账号',
	'passwordReset.request.title': '找回密码',
	'passwordReset.request.unknownError': '暂时无法处理请求，请稍后重试',
	'passwordReset.status.accountDisabledBody':
		'该账号当前不可用，无法完成密码找回。',
	'passwordReset.status.accountDisabledTitle': '账号暂时不可用',
	'passwordReset.status.expiredBody': '请重新申请密码重置。',
	'passwordReset.status.expiredTitle': '重置链接已过期',
	'passwordReset.status.invalidBody':
		'该重置链接无效、已被替换，或账号状态已发生变化。',
	'passwordReset.status.invalidTitle': '无法找回密码',
	'passwordReset.status.passwordNotSetBody':
		'请使用通行密钥登录；如无法登录，请联系维护者。',
	'passwordReset.status.passwordNotSetTitle': '该账号未设置密码',
	'passwordReset.status.requestAgain': '重新申请',
	'passwordReset.status.retry': '重试',
	'passwordReset.status.subtitle': '当前无法继续找回密码',
	'passwordReset.status.temporaryBody': '请稍后重试。',
	'passwordReset.status.temporaryTitle': '暂时无法完成密码找回',
	'passwordReset.success.body': '请返回登录页面重新登录',
	'passwordReset.success.return': '返回登录',
	'passwordReset.success.title': '密码已更新',
	'passwordReset.support.link': '联系维护者',
	'passwordReset.support.prefix':
		'仅使用通行密钥登录的账号，请直接使用通行密钥。如果账号尚未设置密码、尚未完成邮箱验证，或者无法使用通行密钥，请',
	'passwordReset.unavailable.back': '返回首页',
	'passwordReset.unavailable.offlineBody': '离线版不提供密码找回功能',
	'passwordReset.unavailable.onlineBody': '当前部署未提供密码找回功能',
	'passwordReset.unavailable.title': '账号功能不可用',
} as const;

export type TPasswordResetMessageKey = keyof typeof zhCN;

export const passwordResetMessages = {
	en: {
		'passwordReset.confirm.action': 'Update password',
		'passwordReset.confirm.confirmPassword': 'Confirm new password',
		'passwordReset.confirm.email': 'Verified email address',
		'passwordReset.confirm.newPassword': 'New password',
		'passwordReset.confirm.passwordMismatch': 'The passwords do not match',
		'passwordReset.confirm.samePassword':
			'The new password must be different from the current password',
		'passwordReset.confirm.subtitle':
			'Choose a new password for the account',
		'passwordReset.confirm.title': 'Set a new password',
		'passwordReset.confirm.unknownError':
			'The password cannot be updated right now. Try again later',
		'passwordReset.request.action': 'Send reset email',
		'passwordReset.request.identifierLabel':
			'Username or verified email address',
		'passwordReset.request.identifierPlaceholder': 'name@example.com',
		'passwordReset.request.sentBody':
			'If the account has a password and its linked email address is verified, the password reset email will be sent to that address.',
		'passwordReset.request.sentTitle': 'Check your email',
		'passwordReset.request.subtitle':
			'Enter the username or verified email address for the account',
		'passwordReset.request.title': 'Reset your password',
		'passwordReset.request.unknownError':
			'The request cannot be completed right now. Try again later',
		'passwordReset.status.accountDisabledBody':
			'This account is currently unavailable, so its password cannot be reset.',
		'passwordReset.status.accountDisabledTitle': 'Account unavailable',
		'passwordReset.status.expiredBody':
			'Request another password reset email.',
		'passwordReset.status.expiredTitle': 'This reset link has expired',
		'passwordReset.status.invalidBody':
			'This reset link is invalid, has been replaced, or the account has changed.',
		'passwordReset.status.invalidTitle': 'Unable to reset the password',
		'passwordReset.status.passwordNotSetBody':
			'Sign in with a passkey; if you cannot, contact the maintainer.',
		'passwordReset.status.passwordNotSetTitle':
			'This account does not have a password',
		'passwordReset.status.requestAgain': 'Request another email',
		'passwordReset.status.retry': 'Try again',
		'passwordReset.status.subtitle':
			'Password recovery cannot continue right now',
		'passwordReset.status.temporaryBody': 'Try again later.',
		'passwordReset.status.temporaryTitle':
			'Unable to complete the password reset right now',
		'passwordReset.success.body':
			'Return to the sign-in page and sign in again',
		'passwordReset.success.return': 'Return to sign in',
		'passwordReset.success.title': 'Password updated',
		'passwordReset.support.link': 'contact the maintainer',
		'passwordReset.support.prefix':
			'If your account only uses a passkey, sign in with that passkey. If the account does not have a password or verified email, or the passkey cannot be used, please ',
		'passwordReset.unavailable.back': 'Back to home',
		'passwordReset.unavailable.offlineBody':
			'Password recovery is unavailable in the offline edition',
		'passwordReset.unavailable.onlineBody':
			'Password recovery is unavailable in this deployment',
		'passwordReset.unavailable.title': 'Account features unavailable',
	},
	ja: {
		'passwordReset.confirm.action': 'パスワードを更新',
		'passwordReset.confirm.confirmPassword': '新しいパスワード（確認）',
		'passwordReset.confirm.email': '認証済みメールアドレス',
		'passwordReset.confirm.newPassword': '新しいパスワード',
		'passwordReset.confirm.passwordMismatch':
			'入力したパスワードが一致しません',
		'passwordReset.confirm.samePassword':
			'現在のパスワードとは異なる新しいパスワードを設定してください',
		'passwordReset.confirm.subtitle':
			'アカウントの新しいパスワードを設定してください',
		'passwordReset.confirm.title': '新しいパスワードを設定',
		'passwordReset.confirm.unknownError':
			'現在パスワードを更新できません。しばらくしてから再試行してください',
		'passwordReset.request.action': '再設定メールを送信',
		'passwordReset.request.identifierLabel':
			'ユーザー名または認証済みのメールアドレス',
		'passwordReset.request.identifierPlaceholder': 'name@example.com',
		'passwordReset.request.sentBody':
			'アカウントにパスワードが設定されており、そのアカウントのメールアドレス認証が完了している場合、パスワード再設定メールをそのアドレスに送信します。',
		'passwordReset.request.sentTitle': 'メールを確認してください',
		'passwordReset.request.subtitle':
			'ユーザー名または認証済みメールアドレスを入力してください',
		'passwordReset.request.title': 'パスワードを再設定',
		'passwordReset.request.unknownError':
			'現在リクエストを処理できません。しばらくしてから再試行してください',
		'passwordReset.status.accountDisabledBody':
			'このアカウントは現在利用できないため、パスワードを再設定できません。',
		'passwordReset.status.accountDisabledTitle':
			'アカウントを利用できません',
		'passwordReset.status.expiredBody':
			'パスワード再設定メールを再送信してください。',
		'passwordReset.status.expiredTitle':
			'再設定リンクの有効期限が切れています',
		'passwordReset.status.invalidBody':
			'この再設定リンクは無効か、新しいリンクに置き換えられたか、アカウントの状態が変更されています。',
		'passwordReset.status.invalidTitle': 'パスワードを再設定できません',
		'passwordReset.status.passwordNotSetBody':
			'パスキーでログインしてください。ログインできない場合はメンテナーにお問い合わせください。',
		'passwordReset.status.passwordNotSetTitle':
			'このアカウントにはパスワードが設定されていません',
		'passwordReset.status.requestAgain': 'もう一度申請',
		'passwordReset.status.retry': '再試行',
		'passwordReset.status.subtitle':
			'現在、パスワード再設定を続行できません',
		'passwordReset.status.temporaryBody':
			'しばらくしてから再試行してください。',
		'passwordReset.status.temporaryTitle':
			'現在パスワードの再設定を完了できません',
		'passwordReset.success.body':
			'ログインページに戻り、もう一度ログインしてください',
		'passwordReset.success.return': 'ログインに戻る',
		'passwordReset.success.title': 'パスワードを更新しました',
		'passwordReset.support.link': 'メンテナーにお問い合わせください',
		'passwordReset.support.prefix':
			'パスキーのみを使用するアカウントは、そのパスキーでログインしてください。パスワードまたは認証済みメールアドレスがない場合、またはパスキーを使用できない場合は、',
		'passwordReset.unavailable.back': 'ホームに戻る',
		'passwordReset.unavailable.offlineBody':
			'オフライン版ではパスワードの再設定を利用できません',
		'passwordReset.unavailable.onlineBody':
			'このデプロイではパスワードの再設定を利用できません',
		'passwordReset.unavailable.title': 'アカウント機能を利用できません',
	},
	ko: {
		'passwordReset.confirm.action': '비밀번호 업데이트',
		'passwordReset.confirm.confirmPassword': '새 비밀번호 확인',
		'passwordReset.confirm.email': '인증된 이메일 주소',
		'passwordReset.confirm.newPassword': '새 비밀번호',
		'passwordReset.confirm.passwordMismatch':
			'입력한 비밀번호가 일치하지 않습니다',
		'passwordReset.confirm.samePassword':
			'새 비밀번호는 현재 비밀번호와 달라야 합니다',
		'passwordReset.confirm.subtitle':
			'계정에 사용할 새 비밀번호를 설정하세요',
		'passwordReset.confirm.title': '새 비밀번호 설정',
		'passwordReset.confirm.unknownError':
			'현재 비밀번호를 업데이트할 수 없습니다. 잠시 후 다시 시도하세요',
		'passwordReset.request.action': '재설정 메일 보내기',
		'passwordReset.request.identifierLabel':
			'사용자 이름 또는 인증된 이메일 주소',
		'passwordReset.request.identifierPlaceholder': 'name@example.com',
		'passwordReset.request.sentBody':
			'계정에 비밀번호가 설정되어 있고 연결된 이메일 주소의 인증이 완료된 경우, 해당 주소로 비밀번호 재설정 메일이 전송됩니다.',
		'passwordReset.request.sentTitle': '이메일을 확인하세요',
		'passwordReset.request.subtitle':
			'비밀번호를 재설정할 계정을 입력하세요',
		'passwordReset.request.title': '비밀번호 재설정',
		'passwordReset.request.unknownError':
			'현재 요청을 처리할 수 없습니다. 잠시 후 다시 시도하세요',
		'passwordReset.status.accountDisabledBody':
			'이 계정은 현재 사용할 수 없어 비밀번호를 재설정할 수 없습니다.',
		'passwordReset.status.accountDisabledTitle': '계정을 사용할 수 없음',
		'passwordReset.status.expiredBody':
			'비밀번호 재설정 메일을 다시 요청하세요.',
		'passwordReset.status.expiredTitle': '재설정 링크가 만료되었습니다',
		'passwordReset.status.invalidBody':
			'이 재설정 링크는 유효하지 않거나 새 링크로 교체되었거나 계정 상태가 변경되었습니다.',
		'passwordReset.status.invalidTitle': '비밀번호를 재설정할 수 없습니다',
		'passwordReset.status.passwordNotSetBody':
			'패스키로 로그인하세요. 로그인할 수 없다면 메인테이너에게 문의하세요.',
		'passwordReset.status.passwordNotSetTitle':
			'이 계정에는 비밀번호가 설정되어 있지 않습니다',
		'passwordReset.status.requestAgain': '다시 요청',
		'passwordReset.status.retry': '다시 시도',
		'passwordReset.status.subtitle':
			'지금은 비밀번호 재설정을 계속할 수 없습니다',
		'passwordReset.status.temporaryBody': '잠시 후 다시 시도하세요.',
		'passwordReset.status.temporaryTitle':
			'현재 비밀번호 재설정을 완료할 수 없습니다',
		'passwordReset.success.body':
			'로그인 페이지로 돌아가 다시 로그인하세요',
		'passwordReset.success.return': '로그인으로 돌아가기',
		'passwordReset.success.title': '비밀번호가 업데이트되었습니다',
		'passwordReset.support.link': '메인테이너에게 문의하세요',
		'passwordReset.support.prefix':
			'패스키만 사용하는 계정은 해당 패스키로 로그인하세요. 비밀번호 또는 인증된 이메일 주소가 없거나 패스키를 사용할 수 없다면 ',
		'passwordReset.unavailable.back': '홈으로 돌아가기',
		'passwordReset.unavailable.offlineBody':
			'오프라인 버전에서는 비밀번호 재설정을 사용할 수 없습니다',
		'passwordReset.unavailable.onlineBody':
			'이 배포에서는 비밀번호 재설정을 사용할 수 없습니다',
		'passwordReset.unavailable.title': '계정 기능을 사용할 수 없음',
	},
	'zh-CN': zhCN,
	'zh-TW': {
		'passwordReset.confirm.action': '更新密碼',
		'passwordReset.confirm.confirmPassword': '確認新密碼',
		'passwordReset.confirm.email': '已完成驗證的電子郵件地址',
		'passwordReset.confirm.newPassword': '新密碼',
		'passwordReset.confirm.passwordMismatch': '兩次輸入的密碼不一致',
		'passwordReset.confirm.samePassword': '新密碼不能與目前密碼相同',
		'passwordReset.confirm.subtitle': '請為帳號設定新密碼',
		'passwordReset.confirm.title': '設定新密碼',
		'passwordReset.confirm.unknownError': '目前無法更新密碼，請稍後重試',
		'passwordReset.request.action': '傳送重設郵件',
		'passwordReset.request.identifierLabel':
			'使用者名稱或已完成驗證的電子郵件地址',
		'passwordReset.request.identifierPlaceholder': 'name@example.com',
		'passwordReset.request.sentBody':
			'如果帳號已設定密碼，且綁定的電子郵件已完成驗證，密碼重設郵件將傳送至該電子郵件。',
		'passwordReset.request.sentTitle': '請檢查電子郵件',
		'passwordReset.request.subtitle': '請輸入需要重設密碼的帳號',
		'passwordReset.request.title': '重設密碼',
		'passwordReset.request.unknownError': '目前無法處理請求，請稍後重試',
		'passwordReset.status.accountDisabledBody':
			'此帳號目前無法使用，因此無法重設密碼。',
		'passwordReset.status.accountDisabledTitle': '帳號暫時無法使用',
		'passwordReset.status.expiredBody': '請重新申請密碼重設郵件。',
		'passwordReset.status.expiredTitle': '重設連結已過期',
		'passwordReset.status.invalidBody':
			'此重設連結無效、已被取代，或帳號狀態已改變。',
		'passwordReset.status.invalidTitle': '無法重設密碼',
		'passwordReset.status.passwordNotSetBody':
			'請改用通行密鑰登入；如仍無法登入，請聯絡維護者。',
		'passwordReset.status.passwordNotSetTitle': '此帳號尚未設定密碼',
		'passwordReset.status.requestAgain': '重新申請',
		'passwordReset.status.retry': '重試',
		'passwordReset.status.subtitle': '目前無法繼續重設密碼',
		'passwordReset.status.temporaryBody': '請稍後重試。',
		'passwordReset.status.temporaryTitle': '目前無法重設密碼',
		'passwordReset.success.body': '請返回登入頁面重新登入',
		'passwordReset.success.return': '返回登入',
		'passwordReset.success.title': '密碼已更新',
		'passwordReset.support.link': '聯絡維護者',
		'passwordReset.support.prefix':
			'僅使用通行密鑰登入的帳號，請直接使用該通行密鑰。如果帳號尚未設定密碼、尚未完成電子郵件驗證，或者無法使用通行密鑰，請',
		'passwordReset.unavailable.back': '返回首頁',
		'passwordReset.unavailable.offlineBody': '離線版不提供密碼重設功能',
		'passwordReset.unavailable.onlineBody': '目前部署未提供密碼重設功能',
		'passwordReset.unavailable.title': '帳號功能無法使用',
	},
} as const satisfies TLocalizedMessageTable<TPasswordResetMessageKey>;
