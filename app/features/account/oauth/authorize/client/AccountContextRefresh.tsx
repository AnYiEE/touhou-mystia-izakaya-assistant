'use client';

import { useRouter } from 'next/navigation';
import { memo, useEffect, useRef } from 'react';

import { createAccountViewerSignatureFromClientState } from '@/features/account/client/accountViewerSignature';
import { accountStore } from '@/features/account/client/state/accountStore';
import { workspaceStore } from '@/features/account/client/workspace/workspaceStore';
import type { IAccountUserProfile } from '@/features/account/contracts';
import {
	createAccountViewerSignatureFromAccountUser,
	createAnonymousAccountViewerSignature,
} from '@/features/account/viewerSignature';

interface IProps {
	initialUser: Pick<
		IAccountUserProfile,
		'id' | 'nickname' | 'username'
	> | null;
}

export default memo<IProps>(function OAuthAuthorizeAccountContextRefresh({
	initialUser,
}) {
	const router = useRouter();
	const bootstrapStatus = accountStore.shared.bootstrapStatus.use();
	const isLoggedIn = accountStore.shared.isLoggedIn.use();
	const isAuthReconciled = workspaceStore.isAuthReconciled.use();
	const phase = workspaceStore.phase.use();
	const user = accountStore.shared.user.use();
	const renderedSignatureRef = useRef(
		initialUser === null
			? createAnonymousAccountViewerSignature()
			: createAccountViewerSignatureFromAccountUser(initialUser)
	);
	const pendingSignatureRef = useRef<string | null>(null);

	useEffect(() => {
		renderedSignatureRef.current =
			initialUser === null
				? createAnonymousAccountViewerSignature()
				: createAccountViewerSignatureFromAccountUser(initialUser);
		pendingSignatureRef.current = null;
	}, [initialUser]);

	const viewerSignature = createAccountViewerSignatureFromClientState({
		bootstrapStatus,
		isLoggedIn,
		user,
	});

	useEffect(() => {
		const knownSignatures = [
			renderedSignatureRef.current,
			pendingSignatureRef.current,
		];

		if (
			!isAuthReconciled ||
			phase !== 'ready' ||
			knownSignatures.includes(viewerSignature)
		) {
			return;
		}

		pendingSignatureRef.current = viewerSignature;
		router.refresh();
	}, [isAuthReconciled, phase, router, viewerSignature]);

	return null;
});
