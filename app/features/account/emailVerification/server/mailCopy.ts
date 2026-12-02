import { colors } from '@/design/theme/colors/palette';

import { type TLocale } from '@/shared/i18n/locale';
import { translate } from '@/shared/i18n/messages';
import { siteMessages } from '@/shared/site/messages';

interface IEmailVerificationCopy {
	button: string;
	disclaimer: string;
	emailLabel: string;
	fallbackAction: string;
	heading: string;
	ignore: string;
	subject: string;
	subtitle: string;
	usernameLabel: string;
	websiteLabel: string;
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

const EMAIL_VERIFICATION_MAIL_COLORS = {
	background: colors.brown[200],
	body: colors.black[500],
	border: colors.brown[300],
	button: colors.brown[500],
	buttonText: colors.black[900],
	card: colors.brown[50],
	footerText: colors.black[400],
	heading: colors.black[900],
	link: colors.brown[700],
} as const;

const EMAIL_VERIFICATION_MAIL_FONT_FAMILY =
	'-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Noto Sans CJK SC","Microsoft YaHei",sans-serif';

function escapeHtmlAttribute(value: string) {
	return value
		.replaceAll('&', '&amp;')
		.replaceAll('"', '&quot;')
		.replaceAll('<', '&lt;')
		.replaceAll('>', '&gt;');
}

function escapeHtmlText(value: string) {
	return value
		.replaceAll('&', '&amp;')
		.replaceAll('<', '&lt;')
		.replaceAll('>', '&gt;');
}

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
	const brandName = translate(siteMessages, locale, 'site.name');
	const htmlBrandName = escapeHtmlText(brandName);
	const htmlEmail = escapeHtmlText(email);
	const htmlUsername = escapeHtmlText(username);
	const escapedUrl = escapeHtmlAttribute(verificationUrl);
	const verificationTarget = new URL(verificationUrl);
	const siteUrl = escapeHtmlAttribute(verificationTarget.origin);
	const htmlSiteUrl = escapeHtmlText(verificationTarget.origin);
	const faviconUrl = escapeHtmlAttribute(
		new URL('/assets/icon.png', verificationTarget).toString()
	);
	const subject = copy.subject.replaceAll('{brandName}', brandName);
	const htmlBody = `<!doctype html>
<html lang="${locale}" dir="ltr">
	<head>
		<meta charset="utf-8">
		<meta http-equiv="X-UA-Compatible" content="IE=edge">
		<meta name="viewport" content="width=device-width,initial-scale=1">
		<meta name="x-apple-disable-message-reformatting">
		<meta name="format-detection" content="telephone=no,address=no,email=no,date=no,url=no">
		<meta name="color-scheme" content="light only">
		<meta name="supported-color-schemes" content="light only">
		<title>${copy.heading}</title>
		<style>
			html,body{margin:0 auto!important;padding:0!important;width:100%!important;}
			table,td{mso-table-lspace:0pt!important;mso-table-rspace:0pt!important;}
			table{border-collapse:collapse!important;}
			img{border:0;outline:none;text-decoration:none;-ms-interpolation-mode:bicubic;}
			body,table,td,p,a{-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%;}
			@media only screen and (max-width:480px){
				.email-outer{padding:20px 12px!important;}
				.email-gutter{padding-left:22px!important;padding-right:22px!important;}
			}
		</style>
	</head>
	<body style="margin:0;padding:0;background:${EMAIL_VERIFICATION_MAIL_COLORS.background};color:${EMAIL_VERIFICATION_MAIL_COLORS.heading};font-family:${EMAIL_VERIFICATION_MAIL_FONT_FAMILY};">
		<div aria-hidden="true" style="display:none;font-size:1px;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;mso-hide:all;">${htmlBrandName}&nbsp;&middot;&nbsp;${copy.subtitle}</div>
		<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${EMAIL_VERIFICATION_MAIL_COLORS.background}" style="width:100%;background:${EMAIL_VERIFICATION_MAIL_COLORS.background};">
			<tr>
				<td class="email-outer" align="center" style="padding:28px 16px;">
					<!--[if mso]>
					<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0"><tr><td>
					<![endif]-->
					<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${EMAIL_VERIFICATION_MAIL_COLORS.card}" style="width:100%;max-width:600px;background:${EMAIL_VERIFICATION_MAIL_COLORS.card};border:1px solid ${EMAIL_VERIFICATION_MAIL_COLORS.border};border-radius:12px;overflow:hidden;">
						<tr>
							<td class="email-gutter" bgcolor="${EMAIL_VERIFICATION_MAIL_COLORS.card}" style="padding:20px 32px;border-bottom:1px solid ${EMAIL_VERIFICATION_MAIL_COLORS.border};background:${EMAIL_VERIFICATION_MAIL_COLORS.card};">
								<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="left">
									<tr>
										<td width="40" valign="middle">
											<img src="${faviconUrl}" width="40" height="40" alt="" style="display:block;width:40px;height:40px;border:0;border-radius:50%;">
										</td>
										<td width="4" style="width:4px;">&nbsp;</td>
										<td valign="middle">
											<div style="font-size:16px;line-height:24px;font-weight:700;color:${EMAIL_VERIFICATION_MAIL_COLORS.heading};">${htmlBrandName}</div>
										</td>
									</tr>
								</table>
							</td>
						</tr>
						<tr>
							<td class="email-gutter" align="center" style="padding:30px 32px 0;">
								<h1 style="margin:0;font-size:24px;line-height:34px;font-weight:600;color:${EMAIL_VERIFICATION_MAIL_COLORS.heading};">${copy.heading}</h1>
								<p style="margin:6px 0 0;font-size:14px;line-height:22px;color:${EMAIL_VERIFICATION_MAIL_COLORS.body};">${copy.subtitle}</p>
							</td>
						</tr>
						<tr>
							<td class="email-gutter" style="padding:24px 32px 0;">
								<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;border-top:1px solid ${EMAIL_VERIFICATION_MAIL_COLORS.border};border-bottom:1px solid ${EMAIL_VERIFICATION_MAIL_COLORS.border};">
									<tr>
										<td style="padding:12px 12px 12px 0;border-bottom:1px solid ${EMAIL_VERIFICATION_MAIL_COLORS.border};font-size:14px;line-height:20px;color:${EMAIL_VERIFICATION_MAIL_COLORS.body};white-space:nowrap;">${copy.usernameLabel}</td>
										<td align="right" style="padding:12px 0;border-bottom:1px solid ${EMAIL_VERIFICATION_MAIL_COLORS.border};font-size:14px;line-height:20px;font-weight:600;color:${EMAIL_VERIFICATION_MAIL_COLORS.heading};word-break:break-word;overflow-wrap:anywhere;">${htmlUsername}</td>
									</tr>
									<tr>
										<td style="padding:12px 12px 12px 0;font-size:14px;line-height:20px;color:${EMAIL_VERIFICATION_MAIL_COLORS.body};white-space:nowrap;">${copy.emailLabel}</td>
										<td align="right" style="padding:12px 0;font-size:14px;line-height:20px;font-weight:600;color:${EMAIL_VERIFICATION_MAIL_COLORS.heading};word-break:break-word;overflow-wrap:anywhere;">${htmlEmail}</td>
									</tr>
								</table>
							</td>
						</tr>
						<tr>
							<td class="email-gutter" style="padding:24px 32px 0;">
								<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${EMAIL_VERIFICATION_MAIL_COLORS.button}" style="width:100%;background:${EMAIL_VERIFICATION_MAIL_COLORS.button};border-radius:8px;overflow:hidden;">
									<tr>
										<td align="center">
											<a href="${escapedUrl}" style="display:block;padding:12px 18px;border-radius:8px;color:${EMAIL_VERIFICATION_MAIL_COLORS.buttonText};text-align:center;text-decoration:none;font-size:15px;line-height:22px;font-weight:600;">${copy.button}</a>
										</td>
									</tr>
								</table>
							</td>
						</tr>
						<tr>
							<td class="email-gutter" align="center" style="padding:12px 32px 24px;">
								<a href="${escapedUrl}" style="color:${EMAIL_VERIFICATION_MAIL_COLORS.link};text-decoration:underline;font-size:12px;line-height:18px;">${copy.fallbackAction}</a>
							</td>
						</tr>
						<tr>
							<td class="email-gutter" align="center" bgcolor="${EMAIL_VERIFICATION_MAIL_COLORS.card}" style="padding:16px 32px 22px;border-top:1px solid ${EMAIL_VERIFICATION_MAIL_COLORS.border};background:${EMAIL_VERIFICATION_MAIL_COLORS.card};">
								<p style="margin:0;font-size:12px;line-height:18px;color:${EMAIL_VERIFICATION_MAIL_COLORS.body};">${copy.ignore}</p>
								<p style="margin:4px 0 0;font-size:12px;line-height:18px;color:${EMAIL_VERIFICATION_MAIL_COLORS.footerText};">${copy.disclaimer}</p>
								<p style="margin:8px 0 0;font-size:11px;line-height:17px;color:${EMAIL_VERIFICATION_MAIL_COLORS.footerText};">${copy.websiteLabel}<a href="${siteUrl}" target="_blank" rel="noopener noreferrer" style="color:${EMAIL_VERIFICATION_MAIL_COLORS.footerText};text-decoration:underline;word-break:break-all;">${htmlSiteUrl}</a></p>
							</td>
						</tr>
					</table>
					<!--[if mso]>
					</td></tr></table>
					<![endif]-->
				</td>
			</tr>
		</table>
	</body>
</html>`;

	return { fromName: brandName, htmlBody, subject };
}
