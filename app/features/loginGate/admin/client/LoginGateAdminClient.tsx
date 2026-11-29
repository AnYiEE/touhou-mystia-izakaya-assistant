'use client';

import {
	faArrowsRotate,
	faFloppyDisk,
	faKey,
	faShieldHalved,
} from '@fortawesome/free-solid-svg-icons';
import { useCallback, useMemo, useState } from 'react';

import Input from '@/design/ui/components/input';
import Switch from '@/design/ui/components/switch';
import TimeAgo from '@/design/ui/components/timeAgo';

import type { TLoginGateModuleKey } from '@/domain/loginGate/contracts';
import {
	LOGIN_GATE_LIMIT_MAX,
	LOGIN_GATE_WINDOW_SECONDS_MAX,
	LOGIN_GATE_WINDOW_SECONDS_MIN,
	checkLoginGateLimitCount,
	checkLoginGateWindowSeconds,
} from '@/domain/loginGate/registry';

import type { IAdminMeData } from '@/features/account/contracts';
import { AdminConfirmButton } from '@/features/admin/client/components/confirmation';
import { AdminMessage } from '@/features/admin/client/components/feedback';
import {
	AdminPanel,
	AdminPanelTitle,
} from '@/features/admin/client/components/panels';
import {
	AdminHeader,
	AdminShell,
} from '@/features/admin/client/components/shell';
import { AccessAdminNavigation } from '@/features/featureAccess/admin/client/AccessAdminNavigation';
import {
	resetAdminLoginGate,
	resetAllAdminLoginGate,
	updateAdminLoginGate,
} from '@/features/loginGate/admin/client/api';
import type {
	IAdminLoginGateData,
	IAdminLoginGatePatchBody,
} from '@/features/loginGate/contracts';

function createPatchBody(data: IAdminLoginGateData): IAdminLoginGatePatchBody {
	return {
		enabled: data.enabled,
		force_login: data.force_login,
		modules: data.modules.map(
			({
				enabled,
				force_login,
				gate_key,
				limit_count,
				window_seconds,
			}) => ({
				enabled,
				force_login,
				gate_key,
				limit_count,
				window_seconds,
			})
		),
	};
}

export function LoginGateAdminClient({
	admin,
	initialData,
}: {
	admin: IAdminMeData;
	initialData: IAdminLoginGateData;
}) {
	const [data, setData] = useState(initialData);
	const [savedData, setSavedData] = useState(initialData);
	const [isSaving, setIsSaving] = useState(false);
	const [resettingKey, setResettingKey] = useState<
		TLoginGateModuleKey | 'all' | null
	>(null);
	const [openAction, setOpenAction] = useState<string | null>(null);
	const [message, setMessage] = useState<string | null>(null);

	const patchBody = useMemo(() => createPatchBody(data), [data]);
	const isDirty = useMemo(
		() =>
			JSON.stringify(patchBody) !==
			JSON.stringify(createPatchBody(savedData)),
		[patchBody, savedData]
	);
	const isValid = useMemo(
		() =>
			data.modules.every(
				(module) =>
					checkLoginGateLimitCount(module.limit_count) &&
					checkLoginGateWindowSeconds(module.window_seconds)
			),
		[data.modules]
	);

	const updateGlobalSetting = useCallback(
		(
			patch: Partial<Pick<IAdminLoginGateData, 'enabled' | 'force_login'>>
		) => {
			setData((current) => ({ ...current, ...patch }));
			setMessage(null);
		},
		[]
	);

	const updateGlobalEnabled = useCallback(
		(enabled: boolean) => {
			updateGlobalSetting({ enabled });
		},
		[updateGlobalSetting]
	);

	const updateGlobalForceLogin = useCallback(
		(force_login: boolean) => {
			updateGlobalSetting({ force_login });
		},
		[updateGlobalSetting]
	);

	const updateModule = useCallback(
		(
			gateKey: TLoginGateModuleKey,
			patch: Partial<
				Pick<
					IAdminLoginGateData['modules'][number],
					'enabled' | 'force_login' | 'limit_count' | 'window_seconds'
				>
			>
		) => {
			setData((current) => ({
				...current,
				modules: current.modules.map((module) =>
					module.gate_key === gateKey
						? { ...module, ...patch }
						: module
				),
			}));
			setMessage(null);
		},
		[]
	);

	const save = useCallback(() => {
		if (isSaving) {
			return;
		}
		setIsSaving(true);
		setMessage(null);
		void updateAdminLoginGate(patchBody, admin.csrf_token)
			.then((result) => {
				if (result.status === 'error') {
					setMessage(result.displayMessage);
					return;
				}
				setData(result.data);
				setSavedData(result.data);
				setOpenAction(null);
				setMessage('登录门禁设置已保存');
			})
			.catch(() => {
				setMessage('保存登录门禁设置失败');
			})
			.finally(() => {
				setIsSaving(false);
			});
	}, [admin.csrf_token, isSaving, patchBody]);

	const reset = useCallback(
		(gateKey?: TLoginGateModuleKey) => {
			if (resettingKey !== null || isDirty) {
				if (isDirty) {
					setMessage(
						'请先保存当前修改，或恢复已保存配置后再重置匿名记录'
					);
				}
				return;
			}
			const actionKey = gateKey ?? 'all';
			setResettingKey(actionKey);
			setMessage(null);
			const operation =
				gateKey === undefined
					? resetAllAdminLoginGate(admin.csrf_token)
					: resetAdminLoginGate(
							{ gate_keys: [gateKey] },
							admin.csrf_token
						);
			void operation
				.then((result) => {
					if (result.status === 'error') {
						setMessage(result.displayMessage);
						return;
					}
					setData(result.data);
					setSavedData(result.data);
					setOpenAction(null);
					setMessage(
						gateKey === undefined
							? '已重置全部模块的匿名使用记录'
							: '已重置该模块的匿名使用记录'
					);
				})
				.catch(() => {
					setMessage('重置匿名使用记录失败');
				})
				.finally(() => {
					setResettingKey(null);
				});
		},
		[admin.csrf_token, isDirty, resettingKey]
	);

	return (
		<AdminShell>
			<AdminHeader
				icon={faShieldHalved}
				subtitle="控制匿名用户的登录引导，并可统一或逐模块要求登录"
				title="登录门禁"
			/>
			<AccessAdminNavigation />
			{message !== null && <AdminMessage message={message} />}
			<AdminPanel className="space-y-4">
				<AdminPanelTitle icon={faKey}>全局设置</AdminPanelTitle>
				<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
					<div>
						<p className="text-small font-medium text-foreground-800">
							启用登录门禁
						</p>
						<p className="mt-1 text-tiny leading-5 text-foreground-500">
							关闭后所有模块均直接展示完整内容。策略最多在下一轮站点状态轮询后生效。
						</p>
					</div>
					<Switch
						isDisabled={isSaving || resettingKey !== null}
						isSelected={data.enabled}
						onValueChange={updateGlobalEnabled}
					>
						全局启用
					</Switch>
				</div>
				<div className="flex flex-col gap-3 border-t border-default-200/70 pt-4 sm:flex-row sm:items-center sm:justify-between">
					<div>
						<p className="text-small font-medium text-foreground-800">
							全局强制登录
						</p>
						<p className="mt-1 text-tiny leading-5 text-foreground-500">
							开启后，全部已启用模块达到额度时只显示登录入口；关闭后恢复各模块自己的强制登录设置。
						</p>
					</div>
					<Switch
						isDisabled={isSaving || resettingKey !== null}
						isSelected={data.force_login}
						onValueChange={updateGlobalForceLogin}
					>
						全局强制登录
					</Switch>
				</div>
				<div className="text-tiny text-foreground-500">
					<span>
						最后更新：
						{data.updated_at === null ? (
							'暂无记录'
						) : (
							<TimeAgo timestamp={data.updated_at} />
						)}
					</span>
				</div>
			</AdminPanel>

			<div className="grid gap-4 xl:grid-cols-2">
				{data.modules.map((module) => (
					<AdminPanel
						key={module.gate_key}
						className="flex flex-col gap-4"
					>
						<div className="flex items-start justify-between gap-3">
							<div className="min-w-0">
								<h2 className="font-medium text-foreground-800">
									{module.label}
								</h2>
								<p className="mt-1 break-all font-mono text-[0.7rem] leading-4 text-foreground-400">
									{module.gate_key}
								</p>
							</div>
							<Switch
								isDisabled={isSaving || resettingKey !== null}
								size="sm"
								isSelected={module.enabled}
								onValueChange={(enabled) => {
									updateModule(module.gate_key, { enabled });
								}}
							>
								启用
							</Switch>
						</div>
						<div className="grid gap-3 sm:grid-cols-2">
							<Input
								type="number"
								label="窗口内额度"
								isDisabled={isSaving || resettingKey !== null}
								isInvalid={
									!checkLoginGateLimitCount(
										module.limit_count
									)
								}
								min={0}
								max={LOGIN_GATE_LIMIT_MAX}
								value={module.limit_count.toString()}
								onValueChange={(value) => {
									updateModule(module.gate_key, {
										limit_count:
											value.trim() === ''
												? 0
												: Number(value),
									});
								}}
							/>
							<Input
								type="number"
								label="窗口秒数（0为永久）"
								isDisabled={isSaving || resettingKey !== null}
								isInvalid={
									!checkLoginGateWindowSeconds(
										module.window_seconds
									)
								}
								min={LOGIN_GATE_WINDOW_SECONDS_MIN}
								max={LOGIN_GATE_WINDOW_SECONDS_MAX}
								value={module.window_seconds.toString()}
								onValueChange={(value) => {
									updateModule(module.gate_key, {
										window_seconds:
											value.trim() === ''
												? LOGIN_GATE_WINDOW_SECONDS_MIN
												: Number(value),
									});
								}}
							/>
						</div>
						<div className="flex items-start justify-between gap-3 rounded-medium border border-default-200/80 bg-default-50/50 p-3 dark:bg-default-100/10">
							<div className="min-w-0">
								<p className="text-small font-medium text-foreground-800">
									达到额度后强制登录
								</p>
								<p className="mt-1 text-tiny leading-5 text-foreground-500">
									开启后不再显示“本次不再提示”，并覆盖该模块已有的本次会话选择。
								</p>
							</div>
							<Switch
								isDisabled={isSaving || resettingKey !== null}
								size="sm"
								isSelected={module.force_login}
								onValueChange={(force_login) => {
									updateModule(module.gate_key, {
										force_login,
									});
								}}
							>
								强制登录
							</Switch>
						</div>
						<div className="grid gap-1 text-tiny text-foreground-500 sm:grid-cols-2">
							<span>记录版本：{module.revision}</span>
							<span>
								更新时间：
								{module.updated_at === null ? (
									'暂无记录'
								) : (
									<TimeAgo timestamp={module.updated_at} />
								)}
							</span>
						</div>
						<div className="flex justify-end">
							<AdminConfirmButton
								color="warning"
								confirmAction={module.gate_key}
								confirmLabel="确认重置"
								icon={faArrowsRotate}
								isDisabled={
									isDirty || resettingKey !== null || isSaving
								}
								isLoading={resettingKey === module.gate_key}
								openAction={openAction}
								size="sm"
								onConfirm={() => {
									reset(module.gate_key);
								}}
								onOpenChange={setOpenAction}
							>
								重置匿名记录
							</AdminConfirmButton>
						</div>
					</AdminPanel>
				))}
			</div>

			<AdminPanel className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
				<div>
					<p className="text-small font-medium text-foreground-800">
						保存配置
					</p>
					<p className="mt-1 text-tiny leading-5 text-foreground-500">
						窗口设为 0{' '}
						时记录永不过期；修改其他窗口或重置会使记录失效，仅修改额度不会清除记录。重置前请先保存当前修改或恢复为已保存配置。
					</p>
				</div>
				<div className="flex flex-wrap justify-end gap-2">
					<AdminConfirmButton
						color="warning"
						confirmAction="reset-all"
						confirmLabel="确认重置全部"
						icon={faArrowsRotate}
						isDisabled={
							isDirty || resettingKey !== null || isSaving
						}
						isLoading={resettingKey === 'all'}
						openAction={openAction}
						onConfirm={() => {
							reset();
						}}
						onOpenChange={setOpenAction}
					>
						重置全部记录
					</AdminConfirmButton>
					<AdminConfirmButton
						color="primary"
						confirmAction="save"
						confirmColor="primary"
						confirmLabel="确认保存"
						icon={faFloppyDisk}
						isDisabled={
							!isDirty ||
							isSaving ||
							resettingKey !== null ||
							!isValid
						}
						isLoading={isSaving}
						openAction={openAction}
						onConfirm={save}
						onOpenChange={setOpenAction}
					>
						保存设置
					</AdminConfirmButton>
				</div>
			</AdminPanel>
		</AdminShell>
	);
}
