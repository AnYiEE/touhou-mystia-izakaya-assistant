import { colors } from '@/design/theme/colors/palette';

import { type TLocale } from '@/shared/i18n/locale';
import { translate } from '@/shared/i18n/messages';
import { siteMessages } from '@/shared/site/messages';

export interface IAccountMailCopy {
	button: string;
	disclaimer: string;
	fallbackAction: string;
	heading: string;
	ignore: string;
	subject: string;
	subtitle: string;
	websiteLabel: string;
}

export interface IAccountMailDetail {
	label: string;
	value: string;
}

const MAIL_COLORS = {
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

const MAIL_FONT_FAMILY =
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

function createDetailRows(details: ReadonlyArray<IAccountMailDetail>) {
	return details
		.map(
			({ label, value }, index) => `
										<tr>
											<td style="padding:12px 12px 12px 0;${index === details.length - 1 ? '' : `border-bottom:1px solid ${MAIL_COLORS.border};`}font-size:14px;line-height:20px;color:${MAIL_COLORS.body};white-space:nowrap;">${escapeHtmlText(label)}</td>
											<td align="right" style="padding:12px 0;${index === details.length - 1 ? '' : `border-bottom:1px solid ${MAIL_COLORS.border};`}font-size:14px;line-height:20px;font-weight:600;color:${MAIL_COLORS.heading};word-break:break-word;overflow-wrap:anywhere;">${escapeHtmlText(value)}</td>
										</tr>`
		)
		.join('');
}

export function createLocalizedAccountMail({
	actionUrl,
	copy,
	details,
	locale,
}: {
	actionUrl: string;
	copy: IAccountMailCopy;
	details: ReadonlyArray<IAccountMailDetail>;
	locale: TLocale;
}) {
	const brandName = translate(siteMessages, locale, 'site.name');
	const htmlBrandName = escapeHtmlText(brandName);
	const escapedUrl = escapeHtmlAttribute(actionUrl);
	const target = new URL(actionUrl);
	const siteUrl = escapeHtmlAttribute(target.origin);
	const htmlSiteUrl = escapeHtmlText(target.origin);
	const faviconUrl = escapeHtmlAttribute(
		new URL('/assets/icon.png', target).toString()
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
	<body style="margin:0;padding:0;background:${MAIL_COLORS.background};color:${MAIL_COLORS.heading};font-family:${MAIL_FONT_FAMILY};">
		<div aria-hidden="true" style="display:none;font-size:1px;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;mso-hide:all;">${htmlBrandName}&nbsp;&middot;&nbsp;${copy.subtitle}</div>
		<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${MAIL_COLORS.background}" style="width:100%;background:${MAIL_COLORS.background};">
			<tr>
				<td class="email-outer" align="center" style="padding:28px 16px;">
					<!--[if mso]>
					<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0"><tr><td>
					<![endif]-->
					<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${MAIL_COLORS.card}" style="width:100%;max-width:600px;background:${MAIL_COLORS.card};border:1px solid ${MAIL_COLORS.border};border-radius:12px;overflow:hidden;">
						<tr>
							<td class="email-gutter" bgcolor="${MAIL_COLORS.card}" style="padding:20px 32px;border-bottom:1px solid ${MAIL_COLORS.border};background:${MAIL_COLORS.card};">
								<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="left">
									<tr>
										<td width="40" valign="middle">
											<img src="${faviconUrl}" width="40" height="40" alt="" style="display:block;width:40px;height:40px;border:0;border-radius:50%;">
										</td>
										<td width="4" style="width:4px;">&nbsp;</td>
										<td valign="middle">
											<div style="font-size:16px;line-height:24px;font-weight:700;color:${MAIL_COLORS.heading};">${htmlBrandName}</div>
										</td>
									</tr>
								</table>
							</td>
						</tr>
						<tr>
							<td class="email-gutter" align="center" style="padding:30px 32px 0;">
								<h1 style="margin:0;font-size:24px;line-height:34px;font-weight:600;color:${MAIL_COLORS.heading};">${copy.heading}</h1>
								<p style="margin:6px 0 0;font-size:14px;line-height:22px;color:${MAIL_COLORS.body};">${copy.subtitle}</p>
							</td>
						</tr>
						<tr>
							<td class="email-gutter" style="padding:24px 32px 0;">
								<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;border-top:1px solid ${MAIL_COLORS.border};border-bottom:1px solid ${MAIL_COLORS.border};">
									${createDetailRows(details)}
								</table>
							</td>
						</tr>
						<tr>
							<td class="email-gutter" style="padding:24px 32px 0;">
								<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${MAIL_COLORS.button}" style="width:100%;background:${MAIL_COLORS.button};border-radius:8px;overflow:hidden;">
									<tr>
										<td align="center">
											<a href="${escapedUrl}" style="display:block;padding:12px 18px;border-radius:8px;color:${MAIL_COLORS.buttonText};text-align:center;text-decoration:none;font-size:15px;line-height:22px;font-weight:600;">${copy.button}</a>
										</td>
									</tr>
								</table>
							</td>
						</tr>
						<tr>
							<td class="email-gutter" align="center" style="padding:12px 32px 24px;">
								<a href="${escapedUrl}" style="color:${MAIL_COLORS.link};text-decoration:underline;font-size:12px;line-height:18px;">${copy.fallbackAction}</a>
							</td>
						</tr>
						<tr>
							<td class="email-gutter" align="center" bgcolor="${MAIL_COLORS.card}" style="padding:16px 32px 22px;border-top:1px solid ${MAIL_COLORS.border};background:${MAIL_COLORS.card};">
								<p style="margin:0;font-size:12px;line-height:18px;color:${MAIL_COLORS.body};">${copy.ignore}</p>
								<p style="margin:4px 0 0;font-size:12px;line-height:18px;color:${MAIL_COLORS.footerText};">${copy.disclaimer}</p>
								<p style="margin:8px 0 0;font-size:11px;line-height:17px;color:${MAIL_COLORS.footerText};">${copy.websiteLabel}<a href="${siteUrl}" target="_blank" rel="noopener noreferrer" style="color:${MAIL_COLORS.footerText};text-decoration:underline;word-break:break-all;">${htmlSiteUrl}</a></p>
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
