'use client';

import { memo, useEffect } from 'react';

import { accountStore } from '@/features/account/client/state/accountStore';
import { workspaceStore } from '@/features/account/client/workspace/workspaceStore';
import type { IAccountOAuthGrantInitialData } from '@/features/account/contracts';

interface IProps {
	data: IAccountOAuthGrantInitialData | null;
}

export default memo<IProps>(function AccountOAuthGrantInitialDataHydrator({
	data,
}) {
	const owner = workspaceStore.owner.use();
	const phase = workspaceStore.phase.use();

	useEffect(() => {
		const isCurrentAccount =
			data !== null &&
			owner?.kind === 'account' &&
			owner.userId === data.user_id &&
			phase === 'ready';
		accountStore.shared.oauthGrantInitialData.set(
			isCurrentAccount ? data : null
		);

		return () => {
			const current = accountStore.shared.oauthGrantInitialData.get();
			if (current === data || current === null) {
				accountStore.shared.oauthGrantInitialData.set(null);
			}
		};
	}, [data, owner, phase]);

	return null;
});
