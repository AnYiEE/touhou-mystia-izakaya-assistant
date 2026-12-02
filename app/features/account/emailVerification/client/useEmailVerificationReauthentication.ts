'use client';

import { useCallback, useEffect, useState } from 'react';

import {
	type TAccountApiResult,
	startEmailVerificationReauthentication,
} from '@/features/account/client/api';

type TReauthenticationResult = TAccountApiResult<{
	message: string;
	reauthenticated_until: number;
}>;

export function useEmailVerificationReauthentication(csrfToken: string | null) {
	const [isLoading, setIsLoading] = useState(false);
	const [reauthenticatedUntil, setReauthenticatedUntil] = useState(0);
	const isReauthenticated = reauthenticatedUntil > Date.now();

	const clearReauthentication = useCallback(() => {
		setReauthenticatedUntil(0);
	}, []);

	const reauthenticate = useCallback(async () => {
		if (csrfToken === null || isLoading) {
			return {
				httpStatus: 0,
				message: 'email-verification-reauth-required',
				status: 'error',
			} satisfies TReauthenticationResult;
		}
		setIsLoading(true);
		try {
			const result =
				await startEmailVerificationReauthentication(csrfToken);
			if (result.status === 'error') {
				setReauthenticatedUntil(0);
			}
			if (result.status === 'ok') {
				setReauthenticatedUntil(result.data.reauthenticated_until);
			}
			return result;
		} finally {
			setIsLoading(false);
		}
	}, [csrfToken, isLoading]);

	useEffect(() => {
		if (reauthenticatedUntil <= Date.now()) {
			return;
		}
		const timeout = setTimeout(() => {
			setReauthenticatedUntil(0);
		}, reauthenticatedUntil - Date.now());
		return () => {
			clearTimeout(timeout);
		};
	}, [reauthenticatedUntil]);

	return {
		clearReauthentication,
		isLoading,
		isReauthenticated,
		reauthenticate,
	};
}
