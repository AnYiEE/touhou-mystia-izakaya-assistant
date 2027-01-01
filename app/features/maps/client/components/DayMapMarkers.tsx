'use client';

import {
	faClock,
	faDisplay,
	faDoorOpen,
	faFish,
	faLightbulb,
	faMagnifyingGlass,
	faRotate,
	faShuffle,
	faToriiGate,
	faWandMagicSparkles,
	faWineBottle,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { cn } from '@heroui/theme';
import { useFocus, useHover } from '@react-aria/interactions';
import { AnimatePresence, motion } from 'framer-motion';
import {
	type ReactNode,
	createContext,
	memo,
	useCallback,
	useContext,
	useEffect,
	useMemo,
	useState,
} from 'react';

import { CLASSNAME_FOCUS_VISIBLE_OUTLINE } from '@/design/ui/components/constant';
import { useReducedMotion } from '@/design/ui/hooks/useReducedMotion';

import type {
	IDayMapArt,
	IDayMapOverlaySprite,
	TDayMapLabel,
	TDayMapPoint,
} from '@/domain/data/maps/types';

import { useMapAsset } from '@/features/maps/client/assets/MapAssetContext';
import { mapsMessages } from '@/features/maps/client/messages';
import {
	getCharacterSpriteUrl,
	getDayMapFacilitySprite,
	getDayMapFacilitySpriteUrl,
	getDayMapFishingSprite,
	getDayMapFishingSpriteUrl,
	getDayMapInteractionSprite,
	getDayMapInteractionSpriteUrl,
	getDayMapPrayerSprite,
	getDayMapPrayerSpriteUrl,
	getDayMapTaskSprite,
	getDayMapTaskSpriteUrl,
	getDayMapTeleportSprite,
	getDayMapTeleportSpriteUrl,
} from '@/features/maps/client/model/assets';
import {
	DAY_MAP_LAYERS,
	type IDayMapCharacterEntity,
	type IDayMapCollectableEntity,
	type IDayMapInteractionEntity,
	type IDayMapTaskEntity,
	type TDayMapEntity,
	type TDayMapLayer,
	checkTimeLimited,
	getPrimaryProduct,
	toContentPoint,
	toContentRect,
} from '@/features/maps/client/model/dayMapEntities';
import { getDayMapInteractionIcon } from '@/features/maps/client/model/dayMapInteractionIcons';
import {
	DAY_MAP_LAYER_COLORS,
	MAP_GOLD_RING_CLASS_NAME,
	MAP_PILL_ACTIVE_CLASS_NAME,
	MAP_PILL_CLASS_NAME,
	MAP_PILL_HOVER_CLASS_NAME,
} from '@/features/maps/client/model/mapStyles';
import {
	MAP_FADE_ANIMATE,
	MAP_FADE_HIDDEN,
	getMapTransition,
} from '@/features/maps/client/model/motion';
import { useDayMapEntityName } from '@/features/maps/client/model/useDayMapEntityName';

import { useI18n } from '@/shared/i18n/useI18n';

import { useMapAccess } from './MapAccessContext';
import ProductSprite from './ProductSprite';

interface IProps {
	arrival: TDayMapPoint | null;
	art: IDayMapArt;
	entities: ReadonlyArray<TDayMapEntity>;
	hiddenLayers: ReadonlySet<TDayMapLayer>;
	isAreaVisible: boolean;
	isLabelVisible: boolean;
	map: TDayMapLabel;
	onQuickTravel: (entity: TDayMapEntity) => void;
	onRequestTransitionAccess: (entity: TDayMapEntity) => void;
	onSelect: (id: string) => void;
	selectedId: string | null;
}

/** @description Screen pixels per world unit from which marker labels appear. */
const LABEL_VISIBLE_PX_PER_UNIT = 22;
/** @description Screen pixels per world unit from which trigger areas appear. */
const AREA_VISIBLE_PX_PER_UNIT = 10;
const CHARACTER_MIN_HEIGHT_PX = 30;
const CHARACTER_MAX_HEIGHT_PX = 84;
const OVERLAY_LABEL_HEIGHT_PX = 24;
const OVERLAY_LABEL_GAP_PX = 4;

export function getDayMapMarkerVisibility(art: IDayMapArt, zoom: number) {
	const pxPerUnit = art.pixelsPerUnit * zoom;
	return {
		isAreaVisible: pxPerUnit >= AREA_VISIBLE_PX_PER_UNIT,
		isLabelVisible: pxPerUnit >= LABEL_VISIBLE_PX_PER_UNIT,
	};
}

interface IOverlayMarkerInteraction {
	isHovered: boolean;
	setFocused: (source: TOverlayMarkerSource, isFocused: boolean) => void;
	setHovered: (source: TOverlayMarkerSource, isHovered: boolean) => void;
}

type TOverlayMarkerSource = 'label' | 'visual';

const OverlayMarkerInteractionContext =
	createContext<IOverlayMarkerInteraction | null>(null);

const OverlayMarkerInteractionProvider = memo<{
	children: ReactNodeWithoutBoolean;
}>(function OverlayMarkerInteractionProvider({ children }) {
	const [hoveredSource, setHoveredSource] =
		useState<TOverlayMarkerSource | null>(null);
	const [focusedSource, setFocusedSource] =
		useState<TOverlayMarkerSource | null>(null);
	const setHovered = useCallback(
		(source: TOverlayMarkerSource, isHovered: boolean) => {
			setHoveredSource((current) =>
				isHovered ? source : current === source ? null : current
			);
		},
		[]
	);
	const setFocused = useCallback(
		(source: TOverlayMarkerSource, isFocused: boolean) => {
			setFocusedSource((current) =>
				isFocused ? source : current === source ? null : current
			);
		},
		[]
	);
	const value = useMemo(
		() => ({
			isHovered: hoveredSource !== null || focusedSource !== null,
			setFocused,
			setHovered,
		}),
		[focusedSource, hoveredSource, setFocused, setHovered]
	);

	return (
		<OverlayMarkerInteractionContext.Provider value={value}>
			{children}
		</OverlayMarkerInteractionContext.Provider>
	);
});

function useOverlayMarkerInteraction(source: TOverlayMarkerSource) {
	const interaction = useContext(OverlayMarkerInteractionContext);
	const setHovered = interaction?.setHovered;
	const setFocused = interaction?.setFocused;
	const handleHoverChange = useCallback(
		(isHovered: boolean) => setHovered?.(source, isHovered),
		[setHovered, source]
	);
	const handleFocusChange = useCallback(
		(isFocused: boolean) => setFocused?.(source, isFocused),
		[setFocused, source]
	);
	const { hoverProps } = useHover({ onHoverChange: handleHoverChange });
	const { focusProps } = useFocus({ onFocusChange: handleFocusChange });

	useEffect(
		() => () => {
			setHovered?.(source, false);
			setFocused?.(source, false);
		},
		[setFocused, setHovered, source]
	);

	return {
		focusProps,
		hoverProps,
		isHovered: interaction?.isHovered ?? false,
	};
}

function getOverlayLabelOffset(art: IDayMapArt, sprite: IDayMapOverlaySprite) {
	const xScalePx =
		(sprite.offsetX + sprite.width / (2 * sprite.pixelsPerUnit)) *
		art.pixelsPerUnit;
	const yScalePx =
		(-sprite.offsetY + sprite.height / sprite.pixelsPerUnit) *
		art.pixelsPerUnit;
	const yOffsetPx =
		OVERLAY_LABEL_HEIGHT_PX / 2 +
		OVERLAY_LABEL_GAP_PX +
		(sprite.offsetYPx ?? 0);

	return {
		left: `calc(var(--map-zoom, 1) * ${xScalePx}px + ${sprite.offsetXPx ?? 0}px)`,
		top: `calc(var(--map-zoom, 1) * ${yScalePx}px + ${yOffsetPx}px)`,
	};
}

function getTaskIcon(key: string) {
	if (key.startsWith('Bottle_')) {
		return faWineBottle;
	}
	if (key.startsWith('Lantern_')) {
		return faLightbulb;
	}
	return faMagnifyingGlass;
}

function formatCssNumber(value: number) {
	return Number(value.toFixed(4)).toString();
}

const OverlaySpriteVisual = memo(function OverlaySpriteVisual({
	art,
	isSelected,
	label,
	onClick,
	onDoubleClick,
	sprite,
	url,
}: {
	art: IDayMapArt;
	isSelected: boolean;
	label: string;
	onClick: () => void;
	onDoubleClick?: () => void;
	sprite: IDayMapOverlaySprite;
	url: string;
}) {
	const { t } = useI18n(mapsMessages);
	const pxPerUnit = art.pixelsPerUnit;
	const scale = pxPerUnit / sprite.pixelsPerUnit;
	const { focusProps, hoverProps, isHovered } =
		useOverlayMarkerInteraction('visual');
	const asset = useMapAsset(url, { priority: 'high' });
	const isError = asset.status === 'error';
	const handlePress = useCallback(() => {
		if (isError) {
			asset.retry();
			return;
		}
		onClick();
	}, [asset, isError, onClick]);

	return (
		<div
			style={{
				height: 0,
				left: 0,
				position: 'absolute',
				top: 0,
				transform: `translate(${sprite.offsetXPx ?? 0}px, ${sprite.offsetYPx ?? 0}px) scale(var(--map-zoom, 1))`,
				transformOrigin: '0 0',
				width: 0,
				willChange: 'transform',
			}}
		>
			<button
				aria-label={isError ? t('maps.asset.retry') : label}
				aria-pressed={isSelected}
				title={isError ? t('maps.asset.error') : label}
				type="button"
				onClick={handlePress}
				onDoubleClick={onDoubleClick}
				{...focusProps}
				{...hoverProps}
				className={cn(
					'absolute block cursor-pointer',
					CLASSNAME_FOCUS_VISIBLE_OUTLINE
				)}
				style={{
					height: sprite.height * scale,
					left: sprite.offsetX * pxPerUnit,
					top: -sprite.offsetY * pxPerUnit,
					width: sprite.width * scale,
				}}
			>
				<span
					aria-hidden
					className={cn(
						'image-rendering-pixelated flex h-full w-full items-center justify-center bg-[length:100%_100%] bg-no-repeat',
						'transition-[filter,transform] duration-150 motion-reduce:transition-none',
						isHovered && '-translate-y-0.5',
						asset.objectUrl === null &&
							'rounded-full bg-black/55 text-white shadow-md',
						isSelected
							? '[filter:drop-shadow(0_0_1px_#fff)_drop-shadow(0_0_3px_#ffa800)]'
							: isHovered
								? '[filter:drop-shadow(0_0_1px_#fff)_drop-shadow(0_0_2px_#ffa800)]'
								: '[filter:drop-shadow(0_0_1px_rgba(255,255,255,0.9))]'
					)}
					style={{
						backgroundImage:
							asset.objectUrl === null
								? undefined
								: `url('${asset.objectUrl}')`,
					}}
				>
					{isError && <FontAwesomeIcon icon={faRotate} />}
				</span>
			</button>
		</div>
	);
});

const InteractionVisual = memo(function InteractionVisual({
	art,
	entity,
	isSelected,
	map,
	name,
	onSelect,
}: {
	art: IDayMapArt;
	entity: IDayMapInteractionEntity;
	isSelected: boolean;
	name: string;
	map: TDayMapLabel;
	onSelect: (id: string) => void;
}) {
	const { kind } = entity.interaction;
	const sprite = getDayMapInteractionSprite(map, kind);
	const url = getDayMapInteractionSpriteUrl(map, kind);
	const handleClick = useCallback(() => {
		onSelect(entity.id);
	}, [entity.id, onSelect]);
	return sprite === undefined || url === null ? null : (
		<OverlaySpriteVisual
			art={art}
			isSelected={isSelected}
			label={name}
			onClick={handleClick}
			sprite={sprite}
			url={url}
		/>
	);
});

const PrayerVisual = memo(function PrayerVisual({
	art,
	id,
	isSelected,
	label,
	map,
	name,
	onSelect,
}: {
	art: IDayMapArt;
	id: string;
	isSelected: boolean;
	label: string;
	map: TDayMapLabel;
	name: string;
	onSelect: (id: string) => void;
}) {
	const sprite = getDayMapPrayerSprite(map, label);
	const url = getDayMapPrayerSpriteUrl(map, label);
	const handleClick = useCallback(() => {
		onSelect(id);
	}, [id, onSelect]);
	return sprite === undefined || url === null ? null : (
		<OverlaySpriteVisual
			art={art}
			isSelected={isSelected}
			label={name}
			onClick={handleClick}
			sprite={sprite}
			url={url}
		/>
	);
});

const TaskInteractionVisual = memo(function TaskInteractionVisual({
	art,
	entity,
	isSelected,
	map,
	name,
	onSelect,
}: {
	art: IDayMapArt;
	entity: IDayMapTaskEntity;
	isSelected: boolean;
	name: string;
	map: TDayMapLabel;
	onSelect: (id: string) => void;
}) {
	const sprite = getDayMapTaskSprite(map, entity.task.key);
	const url = getDayMapTaskSpriteUrl(map, entity.task.key);
	const handleClick = useCallback(() => {
		onSelect(entity.id);
	}, [entity.id, onSelect]);
	return sprite === undefined || url === null ? null : (
		<OverlaySpriteVisual
			art={art}
			isSelected={isSelected}
			label={name}
			onClick={handleClick}
			sprite={sprite}
			url={url}
		/>
	);
});

const FishingVisual = memo(function FishingVisual({
	art,
	id,
	index,
	isSelected,
	map,
	name,
	onSelect,
}: {
	art: IDayMapArt;
	id: string;
	index: number;
	isSelected: boolean;
	name: string;
	map: TDayMapLabel;
	onSelect: (id: string) => void;
}) {
	const sprite = getDayMapFishingSprite(map, index);
	const url = getDayMapFishingSpriteUrl(map, index);
	const handleClick = useCallback(() => {
		onSelect(id);
	}, [id, onSelect]);
	return sprite === undefined || url === null ? null : (
		<OverlaySpriteVisual
			art={art}
			isSelected={isSelected}
			label={name}
			onClick={handleClick}
			sprite={sprite}
			url={url}
		/>
	);
});

const FacilityVisual = memo(function FacilityVisual({
	art,
	facilityKey,
	id,
	isSelected,
	map,
	name,
	onSelect,
}: {
	art: IDayMapArt;
	facilityKey: string;
	id: string;
	isSelected: boolean;
	name: string;
	map: TDayMapLabel;
	onSelect: (id: string) => void;
}) {
	const sprite = getDayMapFacilitySprite(map, facilityKey);
	const url = getDayMapFacilitySpriteUrl(map, facilityKey);
	const handleClick = useCallback(() => {
		onSelect(id);
	}, [id, onSelect]);
	return sprite === undefined || url === null ? null : (
		<OverlaySpriteVisual
			art={art}
			isSelected={isSelected}
			label={name}
			onClick={handleClick}
			sprite={sprite}
			url={url}
		/>
	);
});

const TeleportVisual = memo(function TeleportVisual({
	art,
	entity,
	index,
	isSelected,
	map,
	name,
	onQuickTravel,
	onSelect,
}: {
	art: IDayMapArt;
	entity: TDayMapEntity;
	index: number;
	isSelected: boolean;
	name: string;
	map: TDayMapLabel;
	onQuickTravel: (entity: TDayMapEntity) => void;
	onSelect: (id: string) => void;
}) {
	const sprite = getDayMapTeleportSprite(map, index);
	const url = getDayMapTeleportSpriteUrl(map, index);
	const handleClick = useCallback(() => {
		onSelect(entity.id);
	}, [entity.id, onSelect]);
	const handleDoubleClick = useCallback(() => {
		onQuickTravel(entity);
	}, [entity, onQuickTravel]);
	return sprite === undefined || url === null ? null : (
		<OverlaySpriteVisual
			art={art}
			isSelected={isSelected}
			label={name}
			onClick={handleClick}
			onDoubleClick={handleDoubleClick}
			sprite={sprite}
			url={url}
		/>
	);
});

/**
 * @description Labels sit inside their marker button, so they are part of its
 * hit area. Their colours switch at once when selection changes.
 */
const MAP_LABEL_CONTENT_CLASS_NAME = cn(
	'flex h-6 items-center gap-1.5 px-2.5 text-tiny font-semibold leading-none',
	MAP_PILL_CLASS_NAME
);
const LABEL_CLASS_NAME = cn(
	'absolute -translate-x-1/2',
	MAP_LABEL_CONTENT_CLASS_NAME
);

interface IAnchorProps {
	children: ReactNodeWithoutBoolean;
	point: readonly [number, number];
	zIndex: number;
}

function Anchor({ children, point, zIndex }: IAnchorProps) {
	return (
		<div
			className="absolute h-0 w-0"
			style={{
				left: point[0],
				top: point[1],
				transform: 'scale(var(--map-inverse-zoom, 1))',
				transformOrigin: '0 0',
				zIndex,
			}}
		>
			{children}
		</div>
	);
}

interface ICharacterMarkerProps {
	art: IDayMapArt;
	entity: IDayMapCharacterEntity;
	isLabelVisible: boolean;
	isSelected: boolean;
	name: string;
	onSelect: (id: string) => void;
	spotIndex: number;
}

const CharacterMarker = memo<ICharacterMarkerProps>(function CharacterMarker({
	art,
	entity,
	isLabelVisible,
	isSelected,
	name,
	onSelect,
	spotIndex,
}) {
	const { character, id, spots } = entity;
	const { kind, sprite } = character;
	const isRandomSpot = spots.length > 1;
	const { t } = useI18n(mapsMessages);
	const characterAsset = useMapAsset(
		sprite === null ? null : getCharacterSpriteUrl(sprite),
		{ priority: 'high' }
	);
	const isAssetError = characterAsset.status === 'error';

	const handleClick = useCallback(() => {
		if (isAssetError) {
			characterAsset.retry();
			return;
		}
		onSelect(id);
	}, [characterAsset, id, isAssetError, onSelect]);

	const heightScalePx =
		sprite === null
			? null
			: (sprite.height / sprite.pixelsPerUnit) * art.pixelsPerUnit;
	const aspectRatio = sprite === null ? 1 : sprite.width / sprite.height;
	const height =
		heightScalePx === null
			? `${CHARACTER_MIN_HEIGHT_PX}px`
			: `clamp(${CHARACTER_MIN_HEIGHT_PX}px, calc(var(--map-zoom, 1) * ${formatCssNumber(heightScalePx)}px), ${CHARACTER_MAX_HEIGHT_PX}px)`;
	const width =
		heightScalePx === null
			? `${CHARACTER_MIN_HEIGHT_PX}px`
			: `clamp(${formatCssNumber(CHARACTER_MIN_HEIGHT_PX * aspectRatio)}px, calc(var(--map-zoom, 1) * ${formatCssNumber(heightScalePx * aspectRatio)}px), ${formatCssNumber(CHARACTER_MAX_HEIGHT_PX * aspectRatio)}px)`;
	const pivotXPercent =
		sprite === null ? 50 : (sprite.pivot[0] / sprite.width) * 100;
	const pivotYPercent =
		sprite === null ? 100 : (sprite.pivot[1] / sprite.height) * 100;

	return (
		<button
			aria-label={isAssetError ? t('maps.asset.retry') : name}
			aria-pressed={isSelected}
			title={isAssetError ? t('maps.asset.error') : name}
			type="button"
			onClick={handleClick}
			className={cn('group absolute', CLASSNAME_FOCUS_VISIBLE_OUTLINE, {
				'opacity-80': isRandomSpot && !isSelected,
			})}
			style={{
				height,
				left: 0,
				top: 0,
				transform: `translate(${formatCssNumber(-pivotXPercent)}%, ${formatCssNumber(-pivotYPercent)}%)`,
				width,
			}}
		>
			<span
				aria-hidden
				className="absolute h-1.5 w-3/5 -translate-x-1/2 rounded-[50%] bg-black/35 blur-[1px]"
				style={{
					left: `${formatCssNumber(pivotXPercent)}%`,
					top: `calc(${formatCssNumber(pivotYPercent)}% - 3px)`,
				}}
			/>
			{sprite === null ? (
				<span className="flex h-full w-full items-center justify-center rounded-full bg-default-300">
					{isAssetError && <FontAwesomeIcon icon={faRotate} />}
				</span>
			) : (
				<span
					aria-hidden
					className={cn(
						'image-rendering-pixelated relative block h-full w-full bg-[length:100%_100%] bg-no-repeat',
						'transition-transform duration-150 group-hover:-translate-y-0.5 motion-reduce:transition-none',
						isSelected
							? '[filter:drop-shadow(0_0_1px_#fff)_drop-shadow(0_0_3px_#ffa800)]'
							: '[filter:drop-shadow(0_0_1px_rgba(255,255,255,0.9))] group-hover:[filter:drop-shadow(0_0_1px_#fff)_drop-shadow(0_0_2px_#ffa800)]'
					)}
					style={{
						backgroundImage:
							characterAsset.objectUrl === null
								? undefined
								: `url('${characterAsset.objectUrl}')`,
					}}
				>
					{isAssetError && <FontAwesomeIcon icon={faRotate} />}
				</span>
			)}
			{(isLabelVisible || isSelected) && (
				<span
					aria-hidden
					className={cn(
						LABEL_CLASS_NAME,
						isSelected
							? MAP_PILL_ACTIVE_CLASS_NAME
							: MAP_PILL_HOVER_CLASS_NAME
					)}
					style={{
						left: `${formatCssNumber(pivotXPercent)}%`,
						top: `calc(${formatCssNumber(pivotYPercent)}% + 4px)`,
					}}
				>
					<span className="flex h-4 w-4 shrink-0 items-center justify-center">
						<span
							aria-hidden
							className={cn(
								'h-1.5 w-1.5 rounded-full',
								DAY_MAP_LAYER_COLORS[kind].dot,
								// Special guests share the selection orange; the ring keeps the dot apart.
								isSelected && 'ring-[1.5px] ring-black/70'
							)}
						/>
					</span>
					<span>{name}</span>
					{isRandomSpot && (
						<span className="opacity-70">
							<FontAwesomeIcon icon={faShuffle} size="xs" />
							{spotIndex + 1}
						</span>
					)}
				</span>
			)}
		</button>
	);
});

interface ICollectableMarkerProps {
	entity: IDayMapCollectableEntity;
	isLabelVisible: boolean;
	isSelected: boolean;
	name: string;
	onSelect: (id: string) => void;
}

const CollectableMarker = memo<ICollectableMarkerProps>(
	function CollectableMarker({
		entity,
		isLabelVisible,
		isSelected,
		name,
		onSelect,
	}) {
		const {
			collectable: { isOffByDefault, showTime },
			id,
		} = entity;
		const primaryProduct = getPrimaryProduct(entity);
		const isTimeLimited = checkTimeLimited(showTime);

		const handleClick = useCallback(() => {
			onSelect(id);
		}, [id, onSelect]);

		return (
			<button
				aria-label={name}
				aria-pressed={isSelected}
				title={name}
				type="button"
				onClick={handleClick}
				className={cn(
					'group absolute -left-[0.9375rem] -top-[0.9375rem] h-[1.875rem] w-[1.875rem] rounded-full',
					CLASSNAME_FOCUS_VISIBLE_OUTLINE
				)}
			>
				<span
					className={cn(
						'flex h-full w-full items-center justify-center rounded-full border-2 bg-[radial-gradient(circle_at_50%_35%,#5b4630,#211810)] shadow-[0_2px_6px_rgba(0,0,0,0.5)] transition-[transform,box-shadow] duration-150 group-hover:scale-110 group-hover:shadow-[0_0_0_3px_rgba(255,168,0,0.45)] motion-reduce:transition-none',
						isOffByDefault && 'border-dashed',
						isSelected
							? 'scale-110 border-[#ffa800] shadow-[0_0_0_3px_rgba(255,168,0,0.55)]'
							: MAP_GOLD_RING_CLASS_NAME
					)}
				>
					{primaryProduct === undefined ? (
						<span className="h-2 w-2 rounded-full bg-[#f3d28b]" />
					) : (
						<ProductSprite
							isDecorative
							product={primaryProduct}
							size={1.25}
							className={cn({ 'opacity-70': isOffByDefault })}
						/>
					)}
				</span>
				{isTimeLimited && (
					<span
						aria-hidden
						className="absolute -right-1 -top-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#ffa800] text-[0.5rem] text-black shadow-sm ring-1 ring-black/40"
					>
						<FontAwesomeIcon icon={faClock} />
					</span>
				)}
				{(isLabelVisible || isSelected) && (
					<span
						aria-hidden
						className={cn(
							LABEL_CLASS_NAME,
							'left-1/2 top-[calc(100%+0.25rem)]',
							isSelected
								? MAP_PILL_ACTIVE_CLASS_NAME
								: MAP_PILL_HOVER_CLASS_NAME
						)}
					>
						{name}
					</span>
				)}
			</button>
		);
	}
);

interface IChipMarkerProps {
	iconClassName: string;
	icon: typeof faDoorOpen;
	id: string;
	isLabelVisible: boolean;
	isSelected: boolean;
	labelOffset?: { left: string; top: string } | undefined;
	name: string;
	onDoubleClick?: (() => void) | undefined;
	onSelect: (id: string) => void;
}

const ChipMarker = memo<IChipMarkerProps>(function ChipMarker({
	icon,
	iconClassName,
	id,
	isLabelVisible,
	isSelected,
	labelOffset,
	name,
	onDoubleClick,
	onSelect,
}) {
	const { focusProps, hoverProps, isHovered } =
		useOverlayMarkerInteraction('label');
	const handleClick = useCallback(() => {
		onSelect(id);
	}, [id, onSelect]);

	const handleDoubleClick = useCallback(() => {
		onDoubleClick?.();
	}, [onDoubleClick]);

	return (
		<button
			aria-label={name}
			aria-pressed={isSelected}
			title={name}
			type="button"
			onClick={handleClick}
			onDoubleClick={handleDoubleClick}
			{...focusProps}
			{...hoverProps}
			className={cn(
				'absolute left-0 top-0 -translate-x-1/2 -translate-y-1/2',
				MAP_LABEL_CONTENT_CLASS_NAME,
				CLASSNAME_FOCUS_VISIBLE_OUTLINE,
				!(isLabelVisible || isSelected) &&
					'h-7 w-7 justify-center gap-0 px-0',
				isSelected
					? MAP_PILL_ACTIVE_CLASS_NAME
					: cn(
							'hover:bg-black/85 focus-visible:bg-black/85',
							isHovered && 'bg-black/85'
						)
			)}
			style={
				(isLabelVisible || isSelected) && labelOffset !== undefined
					? {
							marginLeft: labelOffset.left,
							marginTop: labelOffset.top,
						}
					: undefined
			}
		>
			<span className="flex h-4 w-4 shrink-0 items-center justify-center">
				<FontAwesomeIcon
					icon={icon}
					className={isSelected ? undefined : iconClassName}
				/>
			</span>
			{(isLabelVisible || isSelected) && name}
		</button>
	);
});

export default memo<IProps>(function DayMapMarkers({
	arrival,
	art,
	entities,
	hiddenLayers,
	isAreaVisible,
	isLabelVisible,
	map,
	onQuickTravel,
	onRequestTransitionAccess,
	onSelect,
	selectedId,
}) {
	const { t } = useI18n(mapsMessages);
	const isReducedMotion = useReducedMotion();

	const getName = useDayMapEntityName();
	const { policy } = useMapAccess();

	// Names and world-to-content coordinates are independent of zoom and selection.
	const markers = useMemo(
		() =>
			entities.map((entity) => ({
				entity,
				name: getName(entity),
				point: toContentPoint(art, entity.position),
				spots:
					'spots' in entity
						? entity.spots.map((spot) => toContentPoint(art, spot))
						: [],
			})),
		[art, entities, getName]
	);

	const transition = getMapTransition(isReducedMotion);

	// Grouped per layer so a layer fades in and out as a whole when toggled.
	const layerNodes = new Map<TDayMapLayer, ReactNode[]>();
	const pushNode = (layer: TDayMapLayer, node: ReactNode) => {
		const nodes = layerNodes.get(layer);
		if (nodes === undefined) {
			layerNodes.set(layer, [node]);
		} else {
			nodes.push(node);
		}
	};

	for (const { entity, name, point, spots } of markers) {
		if (hiddenLayers.has(entity.layer)) {
			continue;
		}
		const isSelected = entity.id === selectedId;

		switch (entity.layer) {
			case 'facility': {
				const sprite = getDayMapFacilitySprite(
					map,
					entity.facility.key
				);
				const labelOffset =
					sprite === undefined
						? undefined
						: getOverlayLabelOffset(art, sprite);
				pushNode(
					entity.layer,
					<OverlayMarkerInteractionProvider key={entity.id}>
						<Anchor
							key={`${entity.id}:visual`}
							point={point}
							zIndex={1}
						>
							<FacilityVisual
								art={art}
								facilityKey={entity.facility.key}
								id={entity.id}
								isSelected={isSelected}
								map={map}
								name={name}
								onSelect={onSelect}
							/>
						</Anchor>
						{(isLabelVisible || isSelected) && (
							<Anchor
								key={entity.id}
								point={point}
								zIndex={isSelected ? 10_000 : 9500}
							>
								<ChipMarker
									icon={faDisplay}
									iconClassName={
										DAY_MAP_LAYER_COLORS.facility.icon
									}
									id={entity.id}
									isLabelVisible={isLabelVisible}
									isSelected={isSelected}
									labelOffset={labelOffset}
									name={name}
									onSelect={onSelect}
								/>
							</Anchor>
						)}
					</OverlayMarkerInteractionProvider>
				);
				break;
			}
			case 'fishing': {
				const rect = toContentRect(art, entity.area);
				const sprite = getDayMapFishingSprite(map, entity.index);
				const labelOffset =
					sprite === undefined
						? undefined
						: getOverlayLabelOffset(art, sprite);
				pushNode(
					entity.layer,
					<div
						key={`area:${entity.id}`}
						aria-hidden
						className={cn(
							'pointer-events-none absolute rounded-lg border-2 border-dashed bg-sky-400/15',
							isSelected
								? 'border-[#ffa800]'
								: 'border-sky-400/70'
						)}
						style={{
							borderRadius:
								'calc(var(--map-inverse-zoom, 1) * 8px)',
							borderWidth:
								'calc(var(--map-inverse-zoom, 1) * 2px)',
							height: rect.height,
							left: rect.left,
							top: rect.top,
							width: rect.width,
						}}
					/>
				);
				pushNode(
					entity.layer,
					<OverlayMarkerInteractionProvider key={entity.id}>
						<Anchor
							key={`${entity.id}:visual`}
							point={point}
							zIndex={1}
						>
							<FishingVisual
								art={art}
								id={entity.id}
								index={entity.index}
								isSelected={isSelected}
								map={map}
								name={name}
								onSelect={onSelect}
							/>
						</Anchor>
						{(isLabelVisible || isSelected) && (
							<Anchor
								key={entity.id}
								point={point}
								zIndex={isSelected ? 10_000 : 3000}
							>
								<ChipMarker
									icon={faFish}
									iconClassName={
										DAY_MAP_LAYER_COLORS.fishing.icon
									}
									id={entity.id}
									isLabelVisible={isLabelVisible}
									isSelected={isSelected}
									labelOffset={labelOffset}
									name={name}
									onSelect={onSelect}
								/>
							</Anchor>
						)}
					</OverlayMarkerInteractionProvider>
				);
				break;
			}
			case 'prayer': {
				const sprite = getDayMapPrayerSprite(map, entity.prayer.label);
				const labelOffset =
					sprite === undefined
						? undefined
						: getOverlayLabelOffset(art, sprite);
				pushNode(
					entity.layer,
					<OverlayMarkerInteractionProvider key={entity.id}>
						<Anchor
							key={`${entity.id}:visual`}
							point={point}
							zIndex={1}
						>
							<PrayerVisual
								art={art}
								id={entity.id}
								isSelected={isSelected}
								label={entity.prayer.label}
								map={map}
								name={name}
								onSelect={onSelect}
							/>
						</Anchor>
						{(isLabelVisible || isSelected) && (
							<Anchor
								key={entity.id}
								point={point}
								zIndex={isSelected ? 10_000 : 8500}
							>
								<ChipMarker
									icon={faToriiGate}
									iconClassName={
										DAY_MAP_LAYER_COLORS.prayer.icon
									}
									id={entity.id}
									isLabelVisible={isLabelVisible}
									isSelected={isSelected}
									labelOffset={labelOffset}
									name={name}
									onSelect={onSelect}
								/>
							</Anchor>
						)}
					</OverlayMarkerInteractionProvider>
				);
				break;
			}
			case 'interaction': {
				const sprite = getDayMapInteractionSprite(
					map,
					entity.interaction.kind
				);
				const labelOffset =
					sprite === undefined
						? undefined
						: getOverlayLabelOffset(art, sprite);
				pushNode(
					entity.layer,
					<OverlayMarkerInteractionProvider key={entity.id}>
						<Anchor
							key={`${entity.id}:visual`}
							point={point}
							zIndex={1}
						>
							<InteractionVisual
								art={art}
								entity={entity}
								isSelected={isSelected}
								map={map}
								name={name}
								onSelect={onSelect}
							/>
						</Anchor>
						{(isLabelVisible || isSelected) && (
							<Anchor
								key={entity.id}
								point={point}
								zIndex={isSelected ? 10_000 : 8500}
							>
								<ChipMarker
									icon={getDayMapInteractionIcon(
										entity.interaction.kind
									)}
									iconClassName={
										DAY_MAP_LAYER_COLORS.interaction.icon
									}
									id={entity.id}
									isLabelVisible={isLabelVisible}
									isSelected={isSelected}
									labelOffset={labelOffset}
									name={name}
									onSelect={onSelect}
								/>
							</Anchor>
						)}
					</OverlayMarkerInteractionProvider>
				);
				break;
			}
			case 'task': {
				const sprite = getDayMapTaskSprite(map, entity.task.key);
				const labelOffset =
					sprite === undefined
						? undefined
						: getOverlayLabelOffset(art, sprite);
				pushNode(
					entity.layer,
					<OverlayMarkerInteractionProvider key={entity.id}>
						<Anchor
							key={`${entity.id}:visual`}
							point={point}
							zIndex={1}
						>
							<TaskInteractionVisual
								art={art}
								entity={entity}
								isSelected={isSelected}
								map={map}
								name={name}
								onSelect={onSelect}
							/>
						</Anchor>
						{(isLabelVisible || isSelected) && (
							<Anchor
								key={entity.id}
								point={point}
								zIndex={isSelected ? 10_000 : 7000}
							>
								<ChipMarker
									icon={getTaskIcon(entity.task.key)}
									iconClassName={
										DAY_MAP_LAYER_COLORS.task.icon
									}
									id={entity.id}
									isLabelVisible={isLabelVisible}
									isSelected={isSelected}
									labelOffset={labelOffset}
									name={name}
									onSelect={onSelect}
								/>
							</Anchor>
						)}
					</OverlayMarkerInteractionProvider>
				);
				break;
			}
			case 'teleport': {
				const sprite = getDayMapTeleportSprite(map, entity.index);
				const labelOffset =
					sprite === undefined
						? undefined
						: getOverlayLabelOffset(art, sprite);
				pushNode(
					entity.layer,
					<OverlayMarkerInteractionProvider key={entity.id}>
						<Anchor
							key={`${entity.id}:visual`}
							point={point}
							zIndex={1}
						>
							<TeleportVisual
								art={art}
								entity={entity}
								index={entity.index}
								isSelected={isSelected}
								map={map}
								name={name}
								onQuickTravel={onQuickTravel}
								onSelect={onSelect}
							/>
						</Anchor>
						{(isLabelVisible || isSelected) && (
							<Anchor
								key={entity.id}
								point={point}
								zIndex={isSelected ? 10_000 : 8000}
							>
								<ChipMarker
									icon={faWandMagicSparkles}
									iconClassName={
										DAY_MAP_LAYER_COLORS.teleport.icon
									}
									id={entity.id}
									isLabelVisible={isLabelVisible}
									isSelected={isSelected}
									labelOffset={labelOffset}
									name={name}
									onDoubleClick={() => {
										onQuickTravel(entity);
									}}
									onSelect={onSelect}
								/>
							</Anchor>
						)}
					</OverlayMarkerInteractionProvider>
				);
				break;
			}
			case 'transition': {
				const { area } = entity.transition;
				if (area !== null && isAreaVisible) {
					const rect = toContentRect(art, area);
					pushNode(
						entity.layer,
						<div
							key={`area:${entity.id}`}
							aria-hidden
							className={cn(
								'pointer-events-none absolute rounded-md border-2 border-dashed bg-indigo-400/10',
								isSelected
									? 'border-[#ffa800]'
									: 'border-indigo-300/70'
							)}
							style={{
								borderRadius:
									'calc(var(--map-inverse-zoom, 1) * 6px)',
								borderWidth:
									'calc(var(--map-inverse-zoom, 1) * 2px)',
								height: rect.height,
								left: rect.left,
								top: rect.top,
								width: rect.width,
							}}
						/>
					);
				}
				pushNode(
					entity.layer,
					<Anchor
						key={entity.id}
						point={point}
						zIndex={isSelected ? 10_000 : 9000}
					>
						<ChipMarker
							icon={faDoorOpen}
							iconClassName={DAY_MAP_LAYER_COLORS.transition.icon}
							id={entity.id}
							isLabelVisible
							isSelected={isSelected}
							name={t('maps.toTarget', { map: name })}
							onDoubleClick={() => {
								if (policy.mode === 'full') {
									onQuickTravel(entity);
								} else {
									onRequestTransitionAccess(entity);
								}
							}}
							onSelect={onSelect}
						/>
					</Anchor>
				);
				break;
			}
			case 'collectable':
				pushNode(
					entity.layer,
					<Anchor
						key={entity.id}
						point={point}
						zIndex={
							isSelected ? 10_000 : 4000 + Math.round(point[1])
						}
					>
						<CollectableMarker
							entity={entity}
							isLabelVisible={isLabelVisible}
							isSelected={isSelected}
							name={name}
							onSelect={onSelect}
						/>
					</Anchor>
				);
				break;

			default:
				spots.forEach((point, spotIndex) => {
					pushNode(
						entity.layer,
						<Anchor
							key={`${entity.id}:${spotIndex}`}
							point={point}
							zIndex={
								isSelected
									? 10_000
									: 1000 + Math.round(point[1])
							}
						>
							<CharacterMarker
								art={art}
								entity={entity}
								isLabelVisible={
									isLabelVisible &&
									entity.layer !== 'resident'
								}
								isSelected={isSelected}
								name={name}
								onSelect={onSelect}
								spotIndex={spotIndex}
							/>
						</Anchor>
					);
				});
		}
	}

	return (
		<div className="absolute left-0 top-0">
			<AnimatePresence initial={false}>
				{DAY_MAP_LAYERS.filter((layer) => layerNodes.has(layer)).map(
					(layer) => (
						// Unpositioned and fully opaque at rest, so markers of all
						// layers still share one stacking context for `zIndex`.
						<motion.div
							key={layer}
							animate={MAP_FADE_ANIMATE}
							exit={MAP_FADE_HIDDEN}
							initial={MAP_FADE_HIDDEN}
							transition={transition}
						>
							{layerNodes.get(layer)}
						</motion.div>
					)
				)}
			</AnimatePresence>
			{arrival !== null && (
				<Anchor point={toContentPoint(art, arrival)} zIndex={9500}>
					<span
						aria-hidden
						className="pointer-events-none absolute -left-5 -top-5 h-10 w-10 animate-ping rounded-full border-4 border-[#ffa800] motion-reduce:animate-none"
					/>
					<span
						className={cn(
							LABEL_CLASS_NAME,
							'pointer-events-none left-0 top-3',
							MAP_PILL_ACTIVE_CLASS_NAME
						)}
					>
						{t('maps.arrival')}
					</span>
				</Anchor>
			)}
		</div>
	);
});
