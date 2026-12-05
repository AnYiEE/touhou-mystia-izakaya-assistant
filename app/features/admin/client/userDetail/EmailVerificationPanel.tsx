'use client';

import {
	faChevronDown,
	faEnvelope,
	faPaperPlane,
	faShieldHalved,
	faUserCheck,
	faUserXmark,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { type Key, memo, useCallback, useMemo } from 'react';

import Button from '@/design/ui/components/button';
import Dropdown, {
	DropdownItem,
	DropdownMenu,
	DropdownTrigger,
} from '@/design/ui/components/dropdown';

import type { IAdminUserDetailData } from '@/features/account/contracts';
import {
	ADMIN_EMAIL_VERIFICATION_SEND_STATUS_LABEL_MAP,
	formatAdminEmailVerificationTimestamp,
	getAdminEmailVerificationErrorLabel,
	getAdminEmailVerificationSendTone,
} from '@/features/account/emailVerification/admin/client/presentation';
import { AdminConfirmButton } from '@/features/admin/client/components/confirmation';
import { AdminEmptyState } from '@/features/admin/client/components/feedback';
import {
	AdminPanel,
	AdminPanelTitle,
} from '@/features/admin/client/components/panels';
import {
	AdminBadge,
	AdminEmailVerificationStatusBadge,
	getAdminEmailVerificationStatus,
} from '@/features/admin/client/components/statusBadges';
import {
	AdminTable,
	AdminTableCell,
	AdminTableHeadCell,
	AdminTableHeader,
	AdminTableHeaderRow,
	AdminTableRow,
} from '@/features/admin/client/components/table';
import { trackEvent } from '@/features/analytics/client/trackEvent';

import { SUPPORTED_LOCALES, type TLocale } from '@/shared/i18n/locale';

import type { TAdminUserDetailConfirmAction } from './contracts';

const LOCALE_LABEL_MAP = {
	en: 'English',
	ja: '日本語',
	ko: '한국어',
	'zh-CN': '简体中文',
	'zh-TW': '繁體中文',
} as const satisfies Record<TLocale, string>;

const LOCALE_BY_KEY: ReadonlyMap<Key, TLocale> = new Map(
	SUPPORTED_LOCALES.map((locale) => [locale, locale])
);

interface IProps {
	confirmAction: TAdminUserDetailConfirmAction;
	data: IAdminUserDetailData['email_verification'];
	isLoading: boolean;
	locale: TLocale;
	onBypassChange: (enabled: boolean) => void;
	onConfirmActionChange: (action: TAdminUserDetailConfirmAction) => void;
	onLocaleChange: (locale: TLocale) => void;
	onResend: () => void;
	onRevokeVerification: () => void;
	onValidatePending: () => void;
}

export const EmailVerificationPanel = memo<IProps>(
	function EmailVerificationPanel({
		confirmAction,
		data,
		isLoading,
		locale,
		onBypassChange,
		onConfirmActionChange,
		onLocaleChange,
		onResend,
		onRevokeVerification,
		onValidatePending,
	}) {
		const { sends, state } = data;
		const status = getAdminEmailVerificationStatus(state);
		const selectedLocaleKeys = useMemo(() => [locale], [locale]);
		const handleLocaleAction = useCallback(
			(key: Key) => {
				const nextLocale = LOCALE_BY_KEY.get(key);
				if (nextLocale !== undefined) {
					trackEvent(
						trackEvent.category.click,
						'admin.emailVerification.changeResendLocale',
						nextLocale
					);
					onLocaleChange(nextLocale);
				}
			},
			[onLocaleChange]
		);
		const hasPendingEmail = state.pending_email !== null;
		return (
			<AdminPanel className="space-y-3">
				<div className="flex flex-wrap items-center justify-between gap-3">
					<AdminPanelTitle className="mb-0" icon={faEnvelope}>
						邮箱验证
					</AdminPanelTitle>
					<AdminEmailVerificationStatusBadge status={status} />
				</div>

				<div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,26rem)]">
					<div className="space-y-3 text-small">
						<div className="grid gap-x-6 gap-y-2 rounded-small border border-default-200/80 p-3 sm:grid-cols-2">
							<div>
								<p className="text-tiny text-foreground-500">
									已验证的邮箱
								</p>
								<p className="break-all font-medium">
									{state.verified_email ?? '无'}
								</p>
							</div>
							<div>
								<p className="text-tiny text-foreground-500">
									待验证的邮箱
								</p>
								<p className="break-all font-medium">
									{state.pending_email ?? '无'}
								</p>
							</div>
							<div>
								<p className="text-tiny text-foreground-500">
									验证来源
								</p>
								<p className="font-medium">
									{state.source === 'both'
										? '邮箱验证、管理员人工通过'
										: state.source === 'email'
											? '邮箱验证'
											: state.source === 'admin'
												? '管理员人工通过'
												: '无'}
								</p>
							</div>
							<div>
								<p className="text-tiny text-foreground-500">
									邮箱验证完成时间
								</p>
								<p className="font-medium">
									{formatAdminEmailVerificationTimestamp(
										state.verified_at
									)}
								</p>
							</div>
							<div>
								<p className="text-tiny text-foreground-500">
									人工通过时间
								</p>
								<p className="font-medium">
									{formatAdminEmailVerificationTimestamp(
										state.admin_bypass_at
									)}
								</p>
							</div>
							<div>
								<p className="text-tiny text-foreground-500">
									发送冷却
								</p>
								<p className="font-medium">
									{state.cooldown_seconds_remaining > 0
										? `${state.cooldown_seconds_remaining}秒`
										: '无'}
								</p>
							</div>
						</div>
					</div>

					<div className="space-y-3 rounded-small border border-default-200/80 p-3">
						<p className="text-small font-medium">管理员操作</p>
						<div className="grid gap-2">
							<Dropdown showArrow>
								<DropdownTrigger>
									<Button
										fullWidth
										className="justify-between"
										endContent={
											<FontAwesomeIcon
												icon={faChevronDown}
												className="w-3 text-default-500"
											/>
										}
										isDisabled={!hasPendingEmail}
										variant="flat"
									>
										{LOCALE_LABEL_MAP[locale]}
									</Button>
								</DropdownTrigger>
								<DropdownMenu
									disallowEmptySelection
									aria-label="选择验证邮件语言"
									selectedKeys={selectedLocaleKeys}
									selectionMode="single"
									onAction={handleLocaleAction}
								>
									{SUPPORTED_LOCALES.map((itemLocale) => (
										<DropdownItem
											key={itemLocale}
											textValue={
												LOCALE_LABEL_MAP[itemLocale]
											}
										>
											{LOCALE_LABEL_MAP[itemLocale]}
										</DropdownItem>
									))}
								</DropdownMenu>
							</Dropdown>
							<Button
								fullWidth
								color="primary"
								isDisabled={!hasPendingEmail || isLoading}
								isLoading={isLoading}
								startContent={
									isLoading ? null : (
										<FontAwesomeIcon
											icon={faPaperPlane}
											className="w-3.5"
										/>
									)
								}
								variant="flat"
								onPress={onResend}
							>
								按所选语言重新发送验证邮件
							</Button>
						</div>
						<div className="grid gap-2">
							{state.pending_email !== null && (
								<AdminConfirmButton
									className="w-full"
									color="warning"
									confirmColor="warning"
									confirmAction="email-verification-validate"
									confirmLabel="确认标记为已验证"
									icon={faUserCheck}
									isLoading={isLoading}
									openAction={confirmAction}
									onOpenChange={onConfirmActionChange}
									onConfirm={onValidatePending}
								>
									将待验证的邮箱标为已验证
								</AdminConfirmButton>
							)}
							{state.verified_at === null ? null : (
								<AdminConfirmButton
									className="w-full"
									color="warning"
									confirmColor="warning"
									confirmAction="email-verification-revoke"
									confirmLabel="确认撤销邮箱验证"
									icon={faUserXmark}
									isLoading={isLoading}
									openAction={confirmAction}
									onOpenChange={onConfirmActionChange}
									onConfirm={onRevokeVerification}
								>
									撤销邮箱验证
								</AdminConfirmButton>
							)}
							{state.admin_bypass_at === null ? (
								<AdminConfirmButton
									className="w-full"
									color="primary"
									confirmColor="primary"
									confirmAction="email-verification-bypass"
									confirmLabel="确认人工通过"
									icon={faShieldHalved}
									isLoading={isLoading}
									openAction={confirmAction}
									onOpenChange={onConfirmActionChange}
									onConfirm={() => {
										onBypassChange(true);
									}}
								>
									无需邮箱，人工通过
								</AdminConfirmButton>
							) : (
								<AdminConfirmButton
									className="w-full"
									color="warning"
									confirmColor="warning"
									confirmAction="email-verification-revoke-bypass"
									confirmLabel="确认撤销人工通过"
									icon={faUserXmark}
									isLoading={isLoading}
									openAction={confirmAction}
									onOpenChange={onConfirmActionChange}
									onConfirm={() => {
										onBypassChange(false);
									}}
								>
									撤销人工通过
								</AdminConfirmButton>
							)}
						</div>
					</div>
				</div>

				<div className="space-y-2">
					<p className="text-small font-medium">最近发送记录</p>
					{sends.length === 0 ? (
						<AdminEmptyState icon={faEnvelope}>
							暂无发送记录
						</AdminEmptyState>
					) : (
						<AdminTable>
							<AdminTableHeader>
								<AdminTableHeaderRow>
									<AdminTableHeadCell>
										时间
									</AdminTableHeadCell>
									<AdminTableHeadCell>
										邮箱
									</AdminTableHeadCell>
									<AdminTableHeadCell>
										来源
									</AdminTableHeadCell>
									<AdminTableHeadCell>
										语言
									</AdminTableHeadCell>
									<AdminTableHeadCell>
										状态
									</AdminTableHeadCell>
									<AdminTableHeadCell>
										错误
									</AdminTableHeadCell>
									<AdminTableHeadCell>
										Request ID
									</AdminTableHeadCell>
									<AdminTableHeadCell>
										事件ID
									</AdminTableHeadCell>
								</AdminTableHeaderRow>
							</AdminTableHeader>
							<tbody>
								{sends.map((send) => (
									<AdminTableRow key={send.id}>
										<AdminTableCell isNowrap>
											{formatAdminEmailVerificationTimestamp(
												send.requested_at
											)}
										</AdminTableCell>
										<AdminTableCell className="break-all">
											{send.email}
										</AdminTableCell>
										<AdminTableCell isNowrap>
											{send.source === 'admin'
												? '管理员'
												: '用户'}
										</AdminTableCell>
										<AdminTableCell isNowrap>
											{LOCALE_LABEL_MAP[send.locale]}
										</AdminTableCell>
										<AdminTableCell isNowrap>
											<AdminBadge
												tone={getAdminEmailVerificationSendTone(
													send.status
												)}
											>
												{
													ADMIN_EMAIL_VERIFICATION_SEND_STATUS_LABEL_MAP[
														send.status
													]
												}
											</AdminBadge>
										</AdminTableCell>
										<AdminTableCell>
											<span
												title={
													send.error_code ?? undefined
												}
											>
												{getAdminEmailVerificationErrorLabel(
													send.error_code
												)}
											</span>
										</AdminTableCell>
										<AdminTableCell>
											{send.request_id ?? '—'}
										</AdminTableCell>
										<AdminTableCell>
											{send.provider_event_id ?? '—'}
										</AdminTableCell>
									</AdminTableRow>
								))}
							</tbody>
						</AdminTable>
					)}
				</div>
			</AdminPanel>
		);
	}
);
