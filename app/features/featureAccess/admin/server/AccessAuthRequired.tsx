import { faShieldHalved } from '@fortawesome/free-solid-svg-icons';

import { AdminAuthRequiredState } from '@/features/admin/client/components/feedback';

export function AccessAuthRequired({
	message,
	title,
}: {
	message: string | null;
	title: string;
}) {
	return (
		<AdminAuthRequiredState
			icon={faShieldHalved}
			message={
				message ?? '请返回管理后台登录，或确认当前账号具有管理员权限。'
			}
			title={title}
		/>
	);
}
