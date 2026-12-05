'use client';

import {
	faHouse,
	faShieldHalved,
	faUser,
} from '@fortawesome/free-solid-svg-icons';
import { useCallback, useState } from 'react';

import { accountStore } from '@/features/account/client/state/accountStore';
import type { IAdminMeData } from '@/features/account/contracts';
import { loginAdmin } from '@/features/admin/client/api';
import { AdminEntryLink } from '@/features/admin/client/components/entryLink';
import { AdminMessage } from '@/features/admin/client/components/feedback';
import {
	AdminPanel,
	AdminPanelTitle,
} from '@/features/admin/client/components/panels';
import {
	AdminHeader,
	AdminShell,
} from '@/features/admin/client/components/shell';
import { ADMIN_NAVIGATION_ENTRIES } from '@/features/admin/client/navigation/adminNavigation';
import { AdminLoginPanel } from '@/features/admin/client/users/AdminLoginPanel';
import type { IAdminDashboardInitialData } from '@/features/admin/contracts';
import { ADMIN_LOGIN_SUBTITLE, ADMIN_MESSAGE_MAP } from '@/features/admin/copy';
import { trackEvent } from '@/features/analytics/client/trackEvent';

export default function AdminDashboardClient({
	initialData,
}: {
	initialData: IAdminDashboardInitialData;
}) {
	const [admin, setAdmin] = useState<IAdminMeData | null>(initialData.admin);
	const [isLoggingIn, setIsLoggingIn] = useState(false);
	const [message, setMessage] = useState<string | null>(initialData.message);
	const [password, setPassword] = useState('');
	const [username, setUsername] = useState('');

	const handleLogin = useCallback(() => {
		if (username.trim() === '' || password === '' || isLoggingIn) {
			return;
		}

		trackEvent(trackEvent.category.click, 'admin.auth.login', 'dashboard');
		setIsLoggingIn(true);
		setMessage(null);
		void loginAdmin({ password, username: username.trim() })
			.then((result) => {
				if (result.status === 'error') {
					setMessage(result.displayMessage);
					return;
				}

				accountStore.shared.adminCsrfToken.set(result.data.csrf_token);
				setAdmin(result.data);
				setPassword('');
			})
			.catch(() => {
				setMessage(ADMIN_MESSAGE_MAP.adminLoginFailed);
			})
			.finally(() => {
				setIsLoggingIn(false);
			});
	}, [isLoggingIn, password, username]);

	if (admin === null) {
		return (
			<AdminShell>
				<AdminHeader
					icon={faShieldHalved}
					subtitle={ADMIN_LOGIN_SUBTITLE}
					title={
						initialData.credentialLoginEnabled
							? '管理员登录'
							: '管理员入口'
					}
				/>
				{initialData.credentialLoginEnabled ? (
					<AdminLoginPanel
						isAdminActionLoading={isLoggingIn}
						message={message}
						password={password}
						trimmedUsername={username.trim()}
						username={username}
						onLogin={handleLogin}
						onPasswordChange={setPassword}
						onUsernameChange={setUsername}
					/>
				) : (
					<AdminPanel className="space-y-3">
						<AdminPanelTitle className="mb-0" icon={faUser}>
							管理员用户ID
						</AdminPanelTitle>
						<p className="text-small">
							请先登录已加入管理员用户ID白名单的普通账号，然后重新访问当前页面。
						</p>
						{message !== null && <AdminMessage message={message} />}
					</AdminPanel>
				)}
			</AdminShell>
		);
	}

	return (
		<AdminShell admin={admin} isNavigationVisible>
			<AdminHeader
				icon={faHouse}
				subtitle="选择要管理的功能"
				title="管理后台"
			/>
			<div className="grid min-w-0 gap-5 lg:grid-cols-2">
				{ADMIN_NAVIGATION_ENTRIES.map((entry) => {
					if (entry.type === 'link') {
						return (
							<AdminPanel key={entry.item.id}>
								<AdminPanelTitle icon={entry.item.icon}>
									{entry.item.label}
								</AdminPanelTitle>
								<AdminEntryLink
									href={entry.item.href}
									icon={entry.item.icon}
									label={entry.item.label}
								/>
							</AdminPanel>
						);
					}

					return (
						<AdminPanel key={entry.group.id}>
							<AdminPanelTitle icon={entry.group.icon}>
								{entry.group.label}
							</AdminPanelTitle>
							<div className="space-y-3">
								{entry.group.sections.map((section) => (
									<section
										key={section.id}
										className="space-y-2"
									>
										{section.label !== undefined && (
											<h2 className="text-tiny font-medium text-foreground-400">
												{section.label}
											</h2>
										)}
										<div className="grid gap-2">
											{section.items.map((item) => (
												<AdminEntryLink
													key={item.id}
													href={item.href}
													icon={item.icon}
													label={item.label}
												/>
											))}
										</div>
									</section>
								))}
							</div>
						</AdminPanel>
					);
				})}
			</div>
		</AdminShell>
	);
}
