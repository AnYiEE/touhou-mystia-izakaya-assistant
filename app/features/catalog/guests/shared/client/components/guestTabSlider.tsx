import { cn } from '@heroui/theme';
import { motion } from 'framer-motion';
import isNil from 'lodash/isNil.js';
import {
	Children,
	type PropsWithChildren,
	cloneElement,
	isValidElement,
	memo,
	useCallback,
	useEffect,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
} from 'react';

import { useReducedMotion } from '@/design/ui/hooks/useReducedMotion';
import { MOTION_DURATION_S, MOTION_EASE } from '@/design/ui/motion';

import type { TTab } from '@/features/catalog/guests/shared/contracts';

import { checkCompatibility } from '@/infrastructure/browser/compatibility/checkCompatibility';

const tabOrder = ['guest', 'food', 'beverage', 'ingredient'] as const;
const REDUCED_MOTION_TRANSITION = { duration: 0 } as const;
const TAB_TRANSITION = {
	duration: MOTION_DURATION_S.slow,
	ease: MOTION_EASE.standard,
} as const;
const TAB_SLIDER_STYLE = { width: `${tabOrder.length * 100}%` } as const;
const TAB_PANEL_STYLE = { flex: `0 0 ${100 / tabOrder.length}%` } as const;

interface IProps {
	heightKey: number | string;
	selectedTabKey: TTab;
}

export default memo<PropsWithChildren<IProps>>(function GuestTabSlider({
	children,
	heightKey,
	selectedTabKey,
}) {
	const isReducedMotion = useReducedMotion();
	const isLargeSlidingPanelAnimationSupported =
		checkCompatibility().largeSlidingPanelAnimation;
	const selectedIndex = tabOrder.indexOf(selectedTabKey);
	const previousSelectedIndexRef = useRef(selectedIndex);
	const panelRefs = useRef<Array<HTMLDivElement | null>>([]);
	const [visibleRange, setVisibleRange] = useState<[number, number]>([
		selectedIndex,
		selectedIndex,
	]);
	const [panelHeights, setPanelHeights] = useState<
		ReadonlyArray<number | undefined>
	>([]);
	const [isTabTransitioning, setIsTabTransitioning] = useState(false);

	const items = Children.toArray(children);
	const tabTransition = isReducedMotion
		? REDUCED_MOTION_TRANSITION
		: TAB_TRANSITION;
	const selectedPanelHeight = panelHeights[selectedIndex] ?? null;
	const tabAnimation = useMemo(
		() => ({ x: `${selectedIndex * -(100 / tabOrder.length)}%` }),
		[selectedIndex]
	);

	useEffect(() => {
		if (!isLargeSlidingPanelAnimationSupported) {
			previousSelectedIndexRef.current = selectedIndex;
			setVisibleRange([selectedIndex, selectedIndex]);
			setIsTabTransitioning(false);
			return;
		}

		const previousSelectedIndex = previousSelectedIndexRef.current;

		if (previousSelectedIndex === selectedIndex) {
			setVisibleRange([selectedIndex, selectedIndex]);
			setIsTabTransitioning(false);
			return;
		}

		setVisibleRange([
			Math.min(previousSelectedIndex, selectedIndex),
			Math.max(previousSelectedIndex, selectedIndex),
		]);
		previousSelectedIndexRef.current = selectedIndex;
		setIsTabTransitioning(!isReducedMotion);
	}, [isLargeSlidingPanelAnimationSupported, isReducedMotion, selectedIndex]);

	const handleAnimationComplete = useCallback(() => {
		setVisibleRange([selectedIndex, selectedIndex]);
		setIsTabTransitioning(false);
	}, [selectedIndex]);

	useLayoutEffect(() => {
		if (
			!isLargeSlidingPanelAnimationSupported ||
			typeof ResizeObserver !== 'undefined'
		) {
			return;
		}

		const selectedPanel = panelRefs.current[selectedIndex];
		if (isNil(selectedPanel)) {
			return;
		}
		const selectedPanelContent = selectedPanel.firstElementChild;
		const measuredElement =
			selectedPanelContent instanceof HTMLElement
				? selectedPanelContent
				: selectedPanel;
		const updateSelectedPanelHeight = () => {
			const nextHeight = measuredElement.getBoundingClientRect().height;
			setPanelHeights((currentHeights) => {
				if (
					currentHeights[selectedIndex] !== undefined &&
					Math.abs(currentHeights[selectedIndex] - nextHeight) < 0.5
				) {
					return currentHeights;
				}
				const nextHeights = [...currentHeights];
				nextHeights[selectedIndex] = nextHeight;
				return nextHeights;
			});
		};
		updateSelectedPanelHeight();
		globalThis.addEventListener('resize', updateSelectedPanelHeight);
		return () => {
			globalThis.removeEventListener('resize', updateSelectedPanelHeight);
		};
	}, [heightKey, isLargeSlidingPanelAnimationSupported, selectedIndex]);

	useLayoutEffect(() => {
		if (
			!isLargeSlidingPanelAnimationSupported ||
			typeof ResizeObserver === 'undefined'
		) {
			return;
		}

		const indexByContentElement = new Map<Element, number>();
		// eslint-disable-next-line compat/compat -- Progressive enhancement; the selected panel still uses resize events without ResizeObserver.
		const resizeObserver = new ResizeObserver((entries) => {
			setPanelHeights((currentHeights) => {
				let nextHeights: Array<number | undefined> | null = null;
				for (const entry of entries) {
					const index = indexByContentElement.get(entry.target);
					if (index === undefined) {
						continue;
					}
					const [borderBoxSize] = entry.borderBoxSize;
					const nextHeight =
						borderBoxSize === undefined
							? entry.contentRect.height
							: borderBoxSize.blockSize;
					if (
						currentHeights[index] !== undefined &&
						Math.abs(currentHeights[index] - nextHeight) < 0.5
					) {
						continue;
					}
					nextHeights ??= [...currentHeights];
					nextHeights[index] = nextHeight;
				}
				return nextHeights ?? currentHeights;
			});
		});

		for (const [index, panel] of panelRefs.current.entries()) {
			if (panel === null) {
				continue;
			}
			const panelContent = panel.firstElementChild;
			const measuredElement =
				panelContent instanceof HTMLElement ? panelContent : panel;
			indexByContentElement.set(measuredElement, index);
			resizeObserver.observe(measuredElement);
		}

		return () => {
			resizeObserver.disconnect();
		};
	}, [heightKey, isLargeSlidingPanelAnimationSupported]);

	if (!isLargeSlidingPanelAnimationSupported) {
		return (
			<div className="overflow-hidden">
				{items.map((child, index) => {
					const tabKey = tabOrder[index] ?? `overflow:${index}`;
					const isSelected = tabKey === selectedTabKey;

					return (
						<div
							key={tabKey}
							aria-hidden={!isSelected}
							inert={isSelected ? undefined : true}
							className={cn(
								'min-h-0 min-w-0 overflow-hidden',
								isSelected ? 'h-auto' : 'hidden h-0'
							)}
						>
							{child}
						</div>
					);
				})}
			</div>
		);
	}

	return (
		<div
			className="overflow-hidden"
			style={{
				height: selectedPanelHeight ?? undefined,
				transition:
					isTabTransitioning ||
					previousSelectedIndexRef.current !== selectedIndex
						? `height ${MOTION_DURATION_S.slow}s ${MOTION_EASE.standard}`
						: undefined,
			}}
		>
			<motion.div
				animate={tabAnimation}
				initial={false}
				onAnimationComplete={handleAnimationComplete}
				transition={tabTransition}
				className="flex will-change-transform"
				style={TAB_SLIDER_STYLE}
			>
				{items.map((child, index) => {
					const tabKey = tabOrder[index] ?? `overflow:${index}`;
					const isSelected = tabKey === selectedTabKey;
					const isVisible = isReducedMotion
						? isSelected
						: isSelected ||
							(index >= visibleRange[0] &&
								index <= visibleRange[1]);
					const isAdjacent = Math.abs(index - selectedIndex) <= 1;
					const shouldRenderContent = isVisible || isAdjacent;
					return (
						<div
							key={tabKey}
							ref={(element) => {
								panelRefs.current[index] = element;
							}}
							aria-hidden={!isSelected}
							inert={isSelected ? undefined : true}
							className={cn(
								'min-h-0 min-w-0 shrink-0 overflow-hidden',
								isVisible ? 'h-auto' : 'h-0'
							)}
							style={TAB_PANEL_STYLE}
						>
							{isValidElement<{ className?: string }>(child)
								? cloneElement(child, {
										className: cn(
											child.props.className,
											!shouldRenderContent && 'hidden',
											shouldRenderContent &&
												!isVisible &&
												'invisible'
										),
									})
								: child}
						</div>
					);
				})}
			</motion.div>
		</div>
	);
});
