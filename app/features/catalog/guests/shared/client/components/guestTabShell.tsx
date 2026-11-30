import { cn } from '@heroui/theme';
import {
	Fragment,
	type Key,
	type ReactNode,
	memo,
	useCallback,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
} from 'react';

import Button from '@/design/ui/components/button';
import PressElement from '@/design/ui/components/pressElement';
import ScrollShadow from '@/design/ui/components/scrollShadow';

import { groupItemsByContentDlc } from '@/domain/availability/contentDlc';
import type { TDlc } from '@/domain/data/shared/types';

import type { IGuestTabStyle } from '@/features/catalog/guests/shared/contracts';
import {
	type TCatalogGuestsTranslate,
	catalogGuestsMessages,
} from '@/features/catalog/guests/shared/messages';
import ContentDlcDivider from '@/features/catalog/shared/client/components/ContentDlcDivider';

import { type TLocale } from '@/shared/i18n/locale';
import { useI18n } from '@/shared/i18n/useI18n';

interface IGuestTabItem<TItemId extends Key, TItemName extends string> {
	dlc: TDlc;
	id: TItemId;
	name: TItemName;
}

interface IProps<TItemId extends Key, TItemName extends string> {
	currentGuest: TItemId | null;
	guestTabStyle: IGuestTabStyle;
	isVisible: boolean;
	onSelect: (id: TItemId, name: TItemName) => void;
	onToggleVisibility: () => void;
	renderAvatar: (id: TItemId, name: TItemName) => ReactNode;
	sortedData: ReadonlyArray<IGuestTabItem<TItemId, TItemName>>;
}

interface IGuestTabEntryProps<TItemId extends Key, TItemName extends string> {
	currentGuest: TItemId | null;
	item: IGuestTabItem<TItemId, TItemName>;
	locale: TLocale;
	onSelect: (id: TItemId, name: TItemName) => void;
	renderAvatar: (id: TItemId, name: TItemName) => ReactNode;
	t: TCatalogGuestsTranslate;
}

const GuestTabEntry = memo(function GuestTabEntry<
	TItemId extends Key,
	TItemName extends string,
>({
	currentGuest,
	item: { id, name },
	locale,
	onSelect,
	renderAvatar,
	t,
}: IGuestTabEntryProps<TItemId, TItemName>) {
	return (
		<PressElement
			as="div"
			data-tutorial-guest={id}
			onPress={() => {
				onSelect(id, name);
			}}
			title={t('guests.guestTab.selectTip', { name })}
			className="group flex cursor-pointer flex-col items-center gap-1"
		>
			{renderAvatar(id, name)}
			<span
				className={cn(
					'w-full text-center text-tiny leading-tight text-default-800 transition-colors group-hover:text-default-900 group-data-[pressed=true]:text-default-900 motion-reduce:transition-none',
					{
						'break-keep [overflow-wrap:break-word]':
							locale === 'ko',
						'text-default-900': id === currentGuest,
					}
				)}
			>
				{name}
			</span>
		</PressElement>
	);
}) as <TItemId extends Key, TItemName extends string>(
	props: IGuestTabEntryProps<TItemId, TItemName>
) => ReactNode;

export default memo(function GuestTabShell<
	TItemId extends Key,
	TItemName extends string,
>({
	currentGuest,
	guestTabStyle,
	isVisible,
	onSelect,
	onToggleVisibility,
	renderAvatar,
	sortedData,
}: IProps<TItemId, TItemName>) {
	const { locale, t } = useI18n(catalogGuestsMessages);
	const [viewportHeight, setViewportHeight] = useState<number | null>(null);

	const contentRef = useRef<HTMLDivElement | null>(null);
	const constraintRef = useRef<HTMLDivElement | null>(null);
	const animationFrameIdRef = useRef<number | null>(null);
	const hasMeasuredRef = useRef(false);
	const previousIsVisibleRef = useRef(isVisible);

	const { mainItems, modSections } = useMemo(
		() => groupItemsByContentDlc(sortedData, ({ dlc }) => dlc),
		[sortedData]
	);

	const updateViewportHeight = useCallback(() => {
		const contentElement = contentRef.current;
		const constraintElement = constraintRef.current;

		if (contentElement === null || constraintElement === null) {
			return;
		}

		const { maxHeight, minHeight } = getComputedStyle(constraintElement);
		const contentHeight = contentElement.getBoundingClientRect().height;
		if (contentHeight === 0) {
			return;
		}
		const maxHeightValue = Number.parseFloat(maxHeight);
		const minHeightValue = Number.parseFloat(minHeight);
		const constrainedHeight = Math.min(
			contentHeight,
			Number.isFinite(maxHeightValue) ? maxHeightValue : contentHeight
		);
		const nextHeight = Math.max(
			Number.isFinite(minHeightValue) ? minHeightValue : 0,
			constrainedHeight
		);

		setViewportHeight((currentHeight) =>
			currentHeight !== null && Math.abs(currentHeight - nextHeight) < 0.5
				? currentHeight
				: nextHeight
		);

		hasMeasuredRef.current = true;
	}, []);

	const cancelViewportHeightUpdate = useCallback(() => {
		if (animationFrameIdRef.current === null) {
			return;
		}

		cancelAnimationFrame(animationFrameIdRef.current);
		animationFrameIdRef.current = null;
	}, []);

	const scheduleViewportHeightUpdate = useCallback(() => {
		cancelViewportHeightUpdate();
		animationFrameIdRef.current = requestAnimationFrame(() => {
			animationFrameIdRef.current = null;
			updateViewportHeight();
		});
	}, [cancelViewportHeightUpdate, updateViewportHeight]);

	useLayoutEffect(() => {
		if (typeof ResizeObserver !== 'undefined' || !isVisible) {
			previousIsVisibleRef.current = false;
			return;
		}

		const isBecomingVisible = !previousIsVisibleRef.current;
		previousIsVisibleRef.current = true;

		if (isBecomingVisible || !hasMeasuredRef.current) {
			updateViewportHeight();
		} else {
			scheduleViewportHeightUpdate();
		}

		globalThis.addEventListener('resize', scheduleViewportHeightUpdate);

		return () => {
			cancelViewportHeightUpdate();
			globalThis.removeEventListener(
				'resize',
				scheduleViewportHeightUpdate
			);
		};
	}, [
		cancelViewportHeightUpdate,
		guestTabStyle.classNames.content,
		isVisible,
		scheduleViewportHeightUpdate,
		updateViewportHeight,
	]);

	useLayoutEffect(() => {
		if (typeof ResizeObserver === 'undefined') {
			return;
		}

		const contentElement = contentRef.current;
		const constraintElement = constraintRef.current;
		if (contentElement === null || constraintElement === null) {
			return;
		}

		// eslint-disable-next-line compat/compat -- This branch only runs when ResizeObserver exists.
		const resizeObserver = new ResizeObserver(() => {
			scheduleViewportHeightUpdate();
		});
		resizeObserver.observe(contentElement);
		resizeObserver.observe(constraintElement);
		globalThis.addEventListener('resize', scheduleViewportHeightUpdate);
		scheduleViewportHeightUpdate();

		return () => {
			cancelViewportHeightUpdate();
			resizeObserver.disconnect();
			globalThis.removeEventListener(
				'resize',
				scheduleViewportHeightUpdate
			);
		};
	}, [
		cancelViewportHeightUpdate,
		guestTabStyle.classNames.content,
		scheduleViewportHeightUpdate,
	]);

	const renderGuestItem = useCallback(
		(item: IGuestTabItem<TItemId, TItemName>) => (
			<GuestTabEntry
				key={item.id}
				currentGuest={currentGuest}
				item={item}
				locale={locale}
				onSelect={onSelect}
				renderAvatar={renderAvatar}
				t={t}
			/>
		),
		[currentGuest, locale, onSelect, renderAvatar, t]
	);

	return (
		<>
			<div className="relative">
				<ScrollShadow
					isEnabled={
						typeof ResizeObserver !== 'undefined' || isVisible
					}
					style={
						viewportHeight === null
							? undefined
							: { height: viewportHeight }
					}
					className="overflow-y-auto transition-[height] duration-300 ease-in-out motion-reduce:transition-none"
				>
					<div ref={contentRef} className="p-2">
						{mainItems.length > 0 && (
							<div className="grid grid-cols-fill-16 justify-around gap-4 lg:grid-cols-fill-20">
								{mainItems.map(renderGuestItem)}
							</div>
						)}
						{modSections.map(({ dlc, items }, sectionIndex) => (
							<Fragment key={dlc}>
								{(mainItems.length > 0 || sectionIndex > 0) && (
									<ContentDlcDivider
										className="my-6"
										dlc={dlc}
									/>
								)}
								<div className="grid grid-cols-fill-16 justify-around gap-4 lg:grid-cols-fill-20">
									{items.map(renderGuestItem)}
								</div>
							</Fragment>
						))}
					</div>
				</ScrollShadow>
				<div
					ref={constraintRef}
					aria-hidden
					className={cn(
						'pointer-events-none absolute left-0 top-0 h-0 w-0 overflow-hidden opacity-0 xl:max-h-[calc(var(--safe-h-dvh)-10.25rem-env(titlebar-area-height,0rem))]',
						guestTabStyle.classNames.content
					)}
				/>
			</div>
			<div className="flex justify-center xl:hidden">
				<Button
					isIconOnly
					size="sm"
					variant="flat"
					onClick={onToggleVisibility}
					aria-label={t(guestTabStyle.ariaLabelKey)}
					className="h-4 w-4/5 text-default-400"
				>
					{guestTabStyle.buttonNode}
				</Button>
			</div>
		</>
	);
}) as <TItemId extends Key, TItemName extends string>(
	props: IProps<TItemId, TItemName>
) => ReactNode;
