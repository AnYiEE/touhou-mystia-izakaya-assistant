'use client';

import { cn } from '@heroui/theme';
import { memo, useLayoutEffect, useMemo, useRef } from 'react';

import { useDesignPreferences } from '@/design/preferences/DesignPreferencesContext';
import Popover, {
	type IPopoverProps,
	PopoverTrigger,
	type PopoverTriggerProps,
} from '@/design/ui/components/popover';

import { accountStore } from '@/features/account/client/state/accountStore';
import {
	useItemPopoverLoginGateActions,
	useItemPopoverSupportContext,
} from '@/features/catalog/shared/client/components/ItemPopoverSupport';
import { type IDefaultOpenedPopover } from '@/features/catalog/shared/client/hooks/useOpenedItemPopover';
import { trackSupportCatalogDetail } from '@/features/donations/client/state/supportNudgeStore';

const KEYBOARD_ACTIVATION_KEYS: ReadonlySet<string> = new Set([
	' ',
	'Enter',
	'Spacebar',
]);

interface ILoginGateItemPopoverProps {
	loginGateOpenRequest?: Pick<
		IDefaultOpenedPopover,
		'requestId' | 'source'
	> | null;
	loginGateRecordId?: number;
}

export const ItemPopover = memo<IPopoverProps & ILoginGateItemPopoverProps>(
	function ItemPopover({
		children,
		classNames,
		loginGateOpenRequest = null,
		loginGateRecordId,
		portalContainer,
		shouldCloseOnInteractOutside,
		...props
	}) {
		const mergedClassNames = useMemo(
			() => ({
				...classNames,
				content: cn('relative', classNames?.content),
			}),
			[classNames]
		);
		const supportContext = useItemPopoverSupportContext();
		const loginGateActions = useItemPopoverLoginGateActions();
		const isAccountModalOpen =
			accountStore.shared.accountModal.isOpen.use();
		const resolvedPortalContainer =
			portalContainer ??
			(isAccountModalOpen
				? (supportContext?.portalContainer ?? undefined)
				: undefined);
		const loginGateOpenRequestId = loginGateOpenRequest?.requestId ?? null;
		const loginGateOpenSource = loginGateOpenRequest?.source ?? null;

		useLayoutEffect(() => {
			if (
				supportContext?.isEnabled !== true ||
				loginGateRecordId === undefined ||
				loginGateActions === null ||
				loginGateOpenRequestId === null ||
				loginGateOpenSource === null
			) {
				return;
			}
			loginGateActions.resolveDefaultOpen(
				supportContext.section,
				loginGateRecordId,
				{
					requestId: loginGateOpenRequestId,
					source: loginGateOpenSource,
				}
			);
		}, [
			loginGateActions,
			loginGateOpenRequestId,
			loginGateOpenSource,
			loginGateRecordId,
			supportContext,
		]);

		return (
			<Popover
				classNames={mergedClassNames}
				{...(resolvedPortalContainer === undefined
					? {}
					: { portalContainer: resolvedPortalContainer })}
				{...(isAccountModalOpen
					? { shouldCloseOnInteractOutside: () => false }
					: shouldCloseOnInteractOutside === undefined
						? {}
						: { shouldCloseOnInteractOutside })}
				{...props}
				{...(children === undefined ? {} : { children })}
			/>
		);
	}
);

interface IItemPopoverTriggerProps
	extends
		Omit<PopoverTriggerProps, 'className'>,
		HTMLButtonElementAttributes {
	shouldStyleExpandedState?: boolean;
	supportRecordId?: number;
}

export const ItemPopoverTrigger = memo<IItemPopoverTriggerProps>(
	function ItemPopoverTrigger({
		className,
		onClickCapture,
		onPress,
		shouldStyleExpandedState = true,
		supportRecordId,
		...props
	}) {
		const { isHighAppearance } = useDesignPreferences();
		const supportContext = useItemPopoverSupportContext();
		const loginGateActions = useItemPopoverLoginGateActions();
		const wasExpandedBeforePressRef = useRef(false);
		const shouldSkipNextClickRef = useRef(false);

		const handleOriginalPress = onPress as
			((event: unknown) => void) | undefined;
		const handleOriginalClickCapture = onClickCapture as
			((event: unknown) => void) | undefined;
		const captureExpandedState = (event: unknown) => {
			const trigger = (event as { target?: EventTarget | null }).target;
			const triggerElement =
				trigger instanceof Element
					? trigger.closest<HTMLElement>('[aria-expanded]')
					: null;
			wasExpandedBeforePressRef.current =
				triggerElement?.getAttribute('aria-expanded') === 'true';
		};
		const handleCountedOpen = () => {
			if (supportRecordId === undefined || !supportContext?.isEnabled) {
				return;
			}
			loginGateActions?.requestCountedOpen(
				supportContext.section,
				supportRecordId
			);
			trackSupportCatalogDetail(supportContext.section, supportRecordId);
		};
		const handleKeyUpCapture = (event: unknown) => {
			const keyboardEvent = event as Partial<KeyboardEvent>;
			if (
				keyboardEvent.key === undefined ||
				!KEYBOARD_ACTIVATION_KEYS.has(keyboardEvent.key)
			) {
				return;
			}
			if (!wasExpandedBeforePressRef.current) {
				handleCountedOpen();
			}
			wasExpandedBeforePressRef.current = false;
		};
		return (
			<span
				onClickCapture={(event: unknown) => {
					if (
						!shouldSkipNextClickRef.current &&
						!wasExpandedBeforePressRef.current
					) {
						handleCountedOpen();
					}
					shouldSkipNextClickRef.current = false;
					wasExpandedBeforePressRef.current = false;
					handleOriginalClickCapture?.(event);
				}}
				onKeyDownCapture={(event: unknown) => {
					const keyboardEvent = event as Partial<KeyboardEvent>;
					// Keyboard activation may synthesize a click before or after keyup.
					shouldSkipNextClickRef.current =
						keyboardEvent.key !== undefined &&
						KEYBOARD_ACTIVATION_KEYS.has(keyboardEvent.key);
					captureExpandedState(event);
				}}
				onKeyUpCapture={handleKeyUpCapture}
				onPointerDownCapture={(event: unknown) => {
					shouldSkipNextClickRef.current = false;
					captureExpandedState(event);
				}}
				className="contents"
			>
				<PopoverTrigger
					onPress={(event: unknown) => {
						handleOriginalPress?.(event);
					}}
					className={cn(
						{
							'aria-expanded:bg-background/40 aria-expanded:opacity-100 aria-expanded:backdrop-blur dark:aria-expanded:bg-content1/40':
								isHighAppearance && shouldStyleExpandedState,
						},
						className
					)}
					{...props}
				/>
			</span>
		);
	}
);

export { PopoverContent as ItemPopoverContent } from '@/design/ui/components/popover';
