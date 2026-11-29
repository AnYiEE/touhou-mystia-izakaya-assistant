'use client';

import {
	type ReactNode,
	createContext,
	memo,
	useCallback,
	useContext,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
} from 'react';

import { useParams } from '@/features/appShell/client/navigation/useParams';
import { usePathname } from '@/features/appShell/client/navigation/usePathname';
import { type IDefaultOpenedPopover } from '@/features/catalog/shared/client/hooks/useOpenedItemPopover';
import { ITEM_PREVIEW_PARAM_NAME } from '@/features/itemSharing/contracts';
import {
	LoginGateSurface,
	useLoginGateAccess,
} from '@/features/loginGate/client/access/useLoginGateAccess';

interface IItemPopoverSupportContext {
	isEnabled: boolean;
	portalContainer: HTMLElement | null;
	section: string;
}

interface IProps {
	children: ReactNode;
}

interface IItemPopoverLoginGateActions {
	requestCountedOpen: (section: string, recordId: number) => void;
	resolveDefaultOpen: (
		section: string,
		recordId: number,
		request: Pick<IDefaultOpenedPopover, 'requestId' | 'source'>
	) => void;
}

const ItemPopoverSupportContext =
	createContext<IItemPopoverSupportContext | null>(null);
const ItemPopoverLoginGateActionsContext =
	createContext<IItemPopoverLoginGateActions | null>(null);

export const ItemPopoverSupportProvider = memo<IProps>(
	function ItemPopoverSupportProvider({ children }) {
		const { params } = useParams();
		const { pathname } = usePathname();
		const access = useLoginGateAccess('catalog.itemDetails', {
			initialMode: 'pending',
		});
		const { bypass, request } = access;
		const [portalContainer, setPortalContainer] =
			useState<HTMLDivElement | null>(null);
		const requestIdRef = useRef(0);
		const countedSpotlightOpenKeysRef = useRef(new Set<string>());

		const isEnabled = !params.has(ITEM_PREVIEW_PARAM_NAME);

		const value = useMemo(
			() => ({ isEnabled, portalContainer, section: pathname }),
			[isEnabled, pathname, portalContainer]
		);
		const requestCountedOpen = useCallback(
			(section: string, recordId: number) => {
				requestIdRef.current += 1;
				request({
					continuationKey: `${section}:${recordId}:interaction:${requestIdRef.current}`,
					shouldCount: true,
				});
			},
			[request]
		);
		const resolveDefaultOpen = useCallback(
			(
				section: string,
				recordId: number,
				openRequest: Pick<IDefaultOpenedPopover, 'requestId' | 'source'>
			) => {
				if (
					openRequest.source === 'url' ||
					openRequest.source === 'history'
				) {
					bypass();
					return;
				}
				const continuationKey = `${section}:${recordId}:spotlight:${openRequest.requestId}`;
				const countedKeys = countedSpotlightOpenKeysRef.current;
				if (countedKeys.has(continuationKey)) {
					return;
				}
				countedKeys.add(continuationKey);
				request({ continuationKey, shouldCount: true });
			},
			[bypass, request]
		);
		const loginGateActions = useMemo<IItemPopoverLoginGateActions>(
			() => ({ requestCountedOpen, resolveDefaultOpen }),
			[requestCountedOpen, resolveDefaultOpen]
		);

		useLayoutEffect(() => {
			if (!isEnabled) {
				bypass();
			}
		}, [bypass, isEnabled]);

		return (
			<>
				<div
					ref={setPortalContainer}
					className="pointer-events-none fixed inset-0 z-40"
				/>
				<LoginGateSurface access={access}>
					<ItemPopoverSupportContext.Provider value={value}>
						<ItemPopoverLoginGateActionsContext.Provider
							value={loginGateActions}
						>
							{children}
						</ItemPopoverLoginGateActionsContext.Provider>
					</ItemPopoverSupportContext.Provider>
				</LoginGateSurface>
			</>
		);
	}
);

export function useItemPopoverSupportContext() {
	return useContext(ItemPopoverSupportContext);
}

export function useItemPopoverLoginGateActions() {
	return useContext(ItemPopoverLoginGateActionsContext);
}
