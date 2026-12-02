import {
	type IAccountMailCopy,
	createLocalizedAccountMail,
} from '@/features/account/email/server/template';

import { type TLocale } from '@/shared/i18n/locale';

interface IEmailVerificationCopy extends IAccountMailCopy {
	emailLabel: string;
	usernameLabel: string;
}

const EMAIL_VERIFICATION_COPY_MAP = {
	en: {
		button: 'Verify email address',
		disclaimer:
			'This link is only for email verification. Do not forward it to anyone.',
		emailLabel: 'Email pending verification',
		fallbackAction: 'Button not working? Open the verification link',
		heading: 'Verify your email address',
		ignore: 'If you did not make this request, please ignore this email.',
		subject: '[{brandName}] Verify your account email',
		subtitle: 'Confirm the account details below',
		usernameLabel: 'Username',
		websiteLabel: 'Website: ',
	},
	ja: {
		button: 'メールアドレスを認証',
		disclaimer:
			'このリンクはメールアドレスの認証専用です。他の人に転送しないでください。',
		emailLabel: '認証するメールアドレス',
		fallbackAction: 'ボタンが動作しない場合は、認証リンクを開いてください',
		heading: 'メールアドレスを認証してください',
		ignore: 'このメールに心当たりがない場合は、破棄してください。',
		subject: '【{brandName}】アカウントのメールアドレス認証',
		subtitle: '以下のアカウント情報を確認してください',
		usernameLabel: 'ユーザー名',
		websiteLabel: 'ウェブサイト：',
	},
	ko: {
		button: '이메일 인증하기',
		disclaimer:
			'이 링크는 이메일 인증에만 사용됩니다. 다른 사람에게 전달하지 마세요.',
		emailLabel: '인증할 이메일',
		fallbackAction: '버튼이 작동하지 않나요? 인증 링크 열기',
		heading: '이메일을 인증해 주세요',
		ignore: '본인이 요청하지 않았다면 이 이메일을 무시해 주세요.',
		subject: '【{brandName}】 계정 이메일 인증',
		subtitle: '아래 계정 정보를 확인하세요',
		usernameLabel: '사용자 이름',
		websiteLabel: '웹사이트: ',
	},
	'zh-CN': {
		button: '完成邮箱验证',
		disclaimer: '此链接仅用于邮箱验证，请勿转发给他人。',
		emailLabel: '待验证的邮箱',
		fallbackAction: '按钮无法使用？在浏览器中打开验证链接',
		heading: '请验证您的邮箱',
		ignore: '如果这不是您本人的操作，请忽略此邮件。',
		subject: '【{brandName}】邮箱验证',
		subtitle: '请确认以下账号信息',
		usernameLabel: '用户名',
		websiteLabel: '官网：',
	},
	'zh-TW': {
		button: '完成電子郵件驗證',
		disclaimer: '此連結僅用於電子郵件驗證，請勿轉發給他人。',
		emailLabel: '待驗證的電子郵件',
		fallbackAction: '按鈕無法使用？在瀏覽器中開啟驗證連結',
		heading: '請驗證您的電子郵件',
		ignore: '如果這不是您本人的操作，請忽略此郵件。',
		subject: '【{brandName}】電子郵件驗證',
		subtitle: '請確認以下帳號資訊',
		usernameLabel: '使用者名稱',
		websiteLabel: '官網：',
	},
} as const satisfies Record<TLocale, IEmailVerificationCopy>;

export function createLocalizedEmailVerificationMail({
	email,
	locale,
	username,
	verificationUrl,
}: {
	email: string;
	locale: TLocale;
	username: string;
	verificationUrl: string;
}) {
	const copy = EMAIL_VERIFICATION_COPY_MAP[locale];
	return createLocalizedAccountMail({
		actionUrl: verificationUrl,
		copy,
		details: [
			{ label: copy.usernameLabel, value: username },
			{ label: copy.emailLabel, value: email },
		],
		locale,
	});
}
