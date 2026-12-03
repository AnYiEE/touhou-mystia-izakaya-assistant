'use client';

import { useEffect } from 'react';

export function useRemoveUrlSearchParam(parameterName: string) {
	useEffect(() => {
		const url = URL.parse(globalThis.location.href);
		if (!url?.searchParams.has(parameterName)) {
			return;
		}

		url.searchParams.delete(parameterName);
		globalThis.history.replaceState(
			globalThis.history.state,
			'',
			`${url.pathname}${url.search}${url.hash}`
		);
	}, [parameterName]);
}
