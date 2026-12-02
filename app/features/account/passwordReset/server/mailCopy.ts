import {
	type IAccountMailCopy,
	createLocalizedAccountMail,
} from '@/features/account/email/server/template';

import { type TLocale } from '@/shared/i18n/locale';

interface IPasswordResetMailCopy extends IAccountMailCopy {
	emailLabel: string;
	usernameLabel: string;
}

const PASSWORD_RESET_COPY_MAP = {
	en: {
		button: 'Set a new password',
		disclaimer:
			'This link can only be used to reset your password and expires after a short time. Do not share it with anyone.',
		emailLabel: 'Verified email address',
		fallbackAction:
			'Button not working? Open the password reset link in your browser',
		heading: 'Reset your password',
		ignore: 'If you did not request a password reset, you can safely ignore this email.',
		subject: '[{brandName}] Reset your account password',
		subtitle: 'Click the button below to set a new password',
		usernameLabel: 'Username',
		websiteLabel: 'Website: ',
	},
	ja: {
		button: '新しいパスワードを設定',
		disclaimer:
			'このリンクはパスワードの再設定専用で、一定時間が経過すると無効になります。他の人に転送しないでください。',
		emailLabel: '認証済みメールアドレス',
		fallbackAction:
			'ボタンが動作しない場合は、ブラウザでパスワード再設定リンクを開いてください',
		heading: 'パスワードを再設定',
		ignore: 'このメールにお心当たりがない場合は、破棄してください。',
		subject: '【{brandName}】アカウントのパスワード再設定',
		subtitle: '以下のボタンから新しいパスワードを設定してください',
		usernameLabel: 'ユーザー名',
		websiteLabel: 'ウェブサイト：',
	},
	ko: {
		button: '새 비밀번호 설정',
		disclaimer:
			'이 링크는 비밀번호 재설정에만 사용할 수 있으며 일정 시간이 지나면 만료됩니다. 다른 사람에게 전달하지 마세요.',
		emailLabel: '인증된 이메일 주소',
		fallbackAction:
			'버튼이 작동하지 않나요? 브라우저에서 비밀번호 재설정 링크 열기',
		heading: '비밀번호 재설정',
		ignore: '비밀번호 재설정을 요청하지 않으셨다면 이 메일을 무시하셔도 됩니다.',
		subject: '【{brandName}】 계정 비밀번호 재설정',
		subtitle: '아래 버튼을 눌러 새 비밀번호를 설정하세요',
		usernameLabel: '사용자 이름',
		websiteLabel: '웹사이트: ',
	},
	'zh-CN': {
		button: '设置新密码',
		disclaimer:
			'此链接仅在短时间内有效且只能用于重置密码，请勿转发给他人。',
		emailLabel: '已完成验证的邮箱地址',
		fallbackAction: '按钮无法使用？请在浏览器中打开密码重置链接',
		heading: '重置密码',
		ignore: '如果这不是您本人的操作，请忽略此邮件。',
		subject: '【{brandName}】账号密码重置',
		subtitle: '请点击下方按钮设置新密码',
		usernameLabel: '用户名',
		websiteLabel: '官网：',
	},
	'zh-TW': {
		button: '設定新密碼',
		disclaimer:
			'此連結僅在短時間內有效且只能用於重設密碼，請勿轉發給他人。',
		emailLabel: '已完成驗證的電子郵件地址',
		fallbackAction: '按鈕無法使用？請在瀏覽器中開啟密碼重設連結',
		heading: '重設密碼',
		ignore: '如果這不是您本人的操作，請忽略此郵件。',
		subject: '【{brandName}】帳號密碼重設',
		subtitle: '請點擊下方按鈕設定新密碼',
		usernameLabel: '使用者名稱',
		websiteLabel: '官網：',
	},
} as const satisfies Record<TLocale, IPasswordResetMailCopy>;

export function createLocalizedPasswordResetMail({
	email,
	locale,
	resetUrl,
	username,
}: {
	email: string;
	locale: TLocale;
	resetUrl: string;
	username: string;
}) {
	const copy = PASSWORD_RESET_COPY_MAP[locale];
	return createLocalizedAccountMail({
		actionUrl: resetUrl,
		copy,
		details: [
			{ label: copy.usernameLabel, value: username },
			{ label: copy.emailLabel, value: email },
		],
		locale,
	});
}
