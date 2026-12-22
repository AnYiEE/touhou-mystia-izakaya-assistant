import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useMemo } from 'react';

import { getPathnameWithoutLocalePrefix } from '@/shared/i18n/routeLocales';

import { usePathname } from './usePathname';

type TUpdateParams = (newParams: URLSearchParams) => void;

function concatParams(pathname: string, params: URLSearchParams) {
	return `${getPathnameWithoutLocalePrefix(pathname)}?${params.toString().replaceAll(/=(&|$)/gu, '$1')}`;
}

export function useParams() {
	const router = useRouter();
	const { pathname } = usePathname();
	const searchParams = useSearchParams();

	const params = useMemo(
		() => new URLSearchParams(searchParams),
		[searchParams]
	);

	const push = useCallback<TUpdateParams>(
		(newParams) => {
			router.push(concatParams(pathname, newParams));
		},
		[pathname, router]
	);

	const pushState = useCallback<TUpdateParams>(
		(newParams) => {
			history.pushState(null, '', concatParams(pathname, newParams));
		},
		[pathname]
	);

	const replace = useCallback<TUpdateParams>(
		(newParams) => {
			router.replace(concatParams(pathname, newParams));
		},
		[pathname, router]
	);

	const replaceState = useCallback<TUpdateParams>(
		(newParams) => {
			history.replaceState(null, '', concatParams(pathname, newParams));
		},
		[pathname]
	);

	return { params, push, pushState, replace, replaceState };
}
