import {
	faArrowRight,
	faChevronDown,
	faPlus,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Select, SelectItem } from '@heroui/select';
import { type Selection } from '@heroui/table';
import { cn } from '@heroui/theme';
import { AnimatePresence, motion } from 'framer-motion';
import {
	memo,
	useCallback,
	useEffect,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
} from 'react';

import { useDesignPreferences } from '@/design/preferences/DesignPreferencesContext';
import Button from '@/design/ui/components/button';
import Card from '@/design/ui/components/card';
import FontAwesomeIconButton from '@/design/ui/components/fontAwesomeIconButton';
import Placeholder from '@/design/ui/components/placeholder';
import { type IPopoverProps } from '@/design/ui/components/popover';
import { selectionToKnownValues } from '@/design/ui/components/selectionKeys';
import Tooltip from '@/design/ui/components/tooltip';
import { useBreakpoint } from '@/design/ui/hooks/useBreakpoint';
import { useReducedMotion } from '@/design/ui/hooks/useReducedMotion';
import { MOTION_DURATION_S, MOTION_EASE } from '@/design/ui/motion';

import { SpecialGuestCatalog } from '@/domain/catalog/guests/SpecialGuestCatalog';
import type { TBeverageId } from '@/domain/data/beverages/types';
import type { TCookerId } from '@/domain/data/cookers/types';
import type { TFoodId } from '@/domain/data/foods/types';
import type { TSpecialGuestId } from '@/domain/data/guests/special/types';
import type { TIngredientId } from '@/domain/data/ingredients/types';
import type { TBeverageTagId, TFoodTagId } from '@/domain/data/tags/types';
import { getMapLabel } from '@/domain/places/localizedLabels';
import { type TRecommendationSortProfile } from '@/domain/recommendations/sortProfiles';

import { trackEvent } from '@/features/analytics/client/trackEvent';
import { specialGuestPlanCatalogPort } from '@/features/catalog/guests/special/client/state/specialGuestPlanCatalogPort';
import Sprite from '@/features/catalog/shared/client/components/Sprite';
import { useCatalogLocalizationRevision } from '@/features/catalog/shared/client/localization/catalogLocalizationRevision';
import {
	compareFoodTagLabels,
	getBeverageTagLabel,
	getFoodTagLabel,
} from '@/features/catalog/shared/client/localization/tagLabels';
import {
	LoginGateSurface,
	useLoginGateAccess,
} from '@/features/loginGate/client/access/useLoginGateAccess';
import LoginGateList from '@/features/loginGate/client/components/LoginGateList';
import LoginGatePrompt from '@/features/loginGate/client/components/LoginGatePrompt';
import { useElementVisibility } from '@/features/loginGate/client/hooks/useElementVisibility';
import { recommendationPreferencesFacade } from '@/features/preferences/client/recommendationPreferencesFacade';
import { specialGuestPlansMessages } from '@/features/specialGuestPlans/client/messages';
import { specialGuestPlansStore } from '@/features/specialGuestPlans/client/state/store';
import { useSpecialGuestPlanRecommendations } from '@/features/specialGuestPlans/client/useSpecialGuestPlanRecommendations';
import type { IResolvedSpecialGuestPlanGroup } from '@/features/specialGuestPlans/contracts';

import { useI18n } from '@/shared/i18n/useI18n';
import { useDocumentVisibility } from '@/shared/react/useDocumentVisibility';
import { checkLengthEmpty } from '@/shared/utilities/collections/check';
import { numberSort } from '@/shared/utilities/sort/numberSort';

import MealRow from './MealRow';
import { SPECIAL_GUEST_PLAN_RECOMMENDATION_MESSAGE_KEYS } from './copy';
import {
	isGuestGroupToggleGuarded,
	isSpecialGuestPlanInteractiveTarget,
} from './dom';
import {
	DRAWER_MEAL_GRID_BREAKPOINTS,
	getDrawerMealGridClassName,
} from './drawerLayout';

const DRAWER_RECOMMENDED_MEAL_RENDER_BATCH_SIZE = 12;
const RECOMMENDED_FILTER_ALL_KEY = '__all__';
const RECOMMENDED_GATE_PREVIEW_COUNTS = {
	four: 12,
	mobile: 2,
	single: 3,
	three: 9,
	two: 6,
} as const;
const RECOMMENDED_GATE_VISIBLE_COUNTS = {
	four: 4,
	mobile: 1,
	single: 1,
	three: 3,
	two: 2,
} as const;
const COLLAPSE_ANIMATE = {
	height: 'auto',
	opacity: 1,
	overflow: 'hidden',
	transitionEnd: { overflow: 'visible' },
} as const;
const COLLAPSE_HIDDEN = { height: 0, opacity: 0, overflow: 'hidden' } as const;
const RECOMMENDED_STATUS_NOTICE_ANIMATE = {
	height: 'auto',
	opacity: 1,
} as const;
const RECOMMENDED_STATUS_NOTICE_HIDDEN = { height: 0, opacity: 0 } as const;
const RECOMMENDED_SELECT_CLASS_NAMES = {
	trigger:
		'bg-default-100/70 data-[hover=true]:bg-default-200/70 dark:bg-default-50/10 dark:data-[hover=true]:bg-default-50/15',
} as const;
const specialGuestPlanCatalog = SpecialGuestCatalog.getInstance();
const countedPlanGroupKeys = new Set<string>();

export default memo(function GuestGroup({
	group,
	isExpanded,
	onCreateMeal,
	onOpenBeverage,
	onOpenCooker,
	onOpenFood,
	onOpenGuest,
	onOpenIngredient,
	onToggleExpanded,
	onVisibleResultsChange,
	popoverPortalProps,
	recommendationSessionKey,
	recommendationSortProfile,
}: {
	group: IResolvedSpecialGuestPlanGroup;
	isExpanded: boolean;
	onCreateMeal: (specialGuest: TSpecialGuestId) => void;
	onOpenBeverage: (beverage: TBeverageId) => void;
	onOpenCooker: (cooker: TCookerId) => void;
	onOpenFood: (food: TFoodId) => void;
	onOpenGuest: (specialGuest: TSpecialGuestId) => void;
	onOpenIngredient: (ingredient: TIngredientId) => void;
	onToggleExpanded: (specialGuest: TSpecialGuestId) => void;
	onVisibleResultsChange: (
		specialGuest: TSpecialGuestId,
		hasVisibleResults: boolean
	) => void;
	popoverPortalProps: Pick<IPopoverProps, 'portalContainer'>;
	recommendationSessionKey: string;
	recommendationSortProfile: TRecommendationSortProfile;
}) {
	const catalogLocalizationRevision = useCatalogLocalizationRevision();
	const { locale, t } = useI18n(specialGuestPlansMessages);
	const recommendedRowClass =
		locale === 'en'
			? 'sm:grid-cols-[11rem_minmax(0,1fr)_minmax(0,1fr)]'
			: 'sm:grid-cols-[8rem_minmax(0,1fr)_minmax(0,1fr)]';
	const { isHighAppearance } = useDesignPreferences();
	const isReducedMotion = useReducedMotion();
	const isControlsCollapsed =
		specialGuestPlansStore.shared.drawer.isControlsCollapsed.use();
	const { breakpoint: recommendedGateLayout } = useBreakpoint(
		isControlsCollapsed
			? DRAWER_MEAL_GRID_BREAKPOINTS.collapsed
			: DRAWER_MEAL_GRID_BREAKPOINTS.expanded,
		'mobile'
	);
	const recommendedGatePreviewCount =
		RECOMMENDED_GATE_PREVIEW_COUNTS[recommendedGateLayout];
	const recommendedGateVisibleCount =
		RECOMMENDED_GATE_VISIBLE_COUNTS[recommendedGateLayout];
	const hiddenBeverages = specialGuestPlanCatalogPort.hiddenBeverages.use();
	const hiddenDlcs = specialGuestPlanCatalogPort.hiddenDlcs.use();
	const hiddenFoods = specialGuestPlanCatalogPort.hiddenFoods.use();
	const hiddenIngredients =
		specialGuestPlanCatalogPort.hiddenIngredients.use();
	const isFamousShop = specialGuestPlanCatalogPort.isFamousShop.use();
	const popularTrend = specialGuestPlanCatalogPort.popularTrend.use();
	const recommendedMaxExtraIngredients =
		recommendationPreferencesFacade.maxExtraIngredients.use();
	const recommendedMaxRating =
		recommendationPreferencesFacade.maxRating.use();
	const recommendedMaxResults =
		recommendationPreferencesFacade.maxResults.use();
	const cardRef = useRef<HTMLDivElement>(null);
	const loginGateAccess = useLoginGateAccess(
		'recommendation.specialGuestPlans',
		{ initialMode: 'pending', parentId: 'special-guest.plan-drawer' }
	);
	const {
		bypass: bypassLoginGate,
		prepare: prepareLoginGate,
		request: requestLoginGate,
	} = loginGateAccess;
	const isDocumentVisible = useDocumentVisibility();
	const handledGateRequestRef = useRef<string | null>(null);
	const preparedGateRequestRef = useRef<string | null>(null);
	const specialGuestName = specialGuestPlanCatalog.getDisplayPropsById(
		group.specialGuest,
		'name'
	);
	const isRecommendedSource = group.mealSource === 'recommended';
	const { meals: recommendedMeals, status: recommendedMealsStatus } =
		useSpecialGuestPlanRecommendations({
			hiddenBeverages,
			hiddenDlcs,
			hiddenFoods,
			hiddenIngredients,
			isEnabled: isRecommendedSource && isExpanded,
			isFamousShop,
			maxExtraIngredients: recommendedMaxExtraIngredients,
			maxRating: recommendedMaxRating,
			maxResults: recommendedMaxResults,
			popularTrend,
			sessionKey: recommendationSessionKey,
			sortProfile: recommendationSortProfile,
			specialGuest: group.specialGuest,
		});
	const [recommendedRenderCount, setRecommendedRenderCount] = useState(0);
	const [selectedRecommendedFoodTag, setSelectedRecommendedFoodTag] =
		useState<TFoodTagId | null>(null);
	const [selectedRecommendedBeverageTag, setSelectedRecommendedBeverageTag] =
		useState<TBeverageTagId | null>(null);
	const [activeRecommendedSetIndex, setActiveRecommendedSetIndex] =
		useState(0);
	const isRecommendedMealsComplete = recommendedMealsStatus === 'complete';
	const isRecommendedMealsError = recommendedMealsStatus === 'error';
	const isRecommendedMealsLoading =
		isExpanded &&
		(recommendedMealsStatus === 'pending' ||
			recommendedMealsStatus === 'partial');
	const displayMeals = isRecommendedSource ? recommendedMeals : group.meals;
	const availableRecommendedSetIndexes = useMemo(
		() =>
			[
				...new Set(
					displayMeals.flatMap(({ recommendedSetIndex }) =>
						recommendedSetIndex === null
							? []
							: [recommendedSetIndex]
					)
				),
			].sort((a, b) => a - b),
		[displayMeals]
	);
	const activeRecommendedSetMeals = useMemo(
		() =>
			isRecommendedSource
				? displayMeals.filter(
						({ recommendedSetIndex }) =>
							recommendedSetIndex === activeRecommendedSetIndex
					)
				: displayMeals,
		[activeRecommendedSetIndex, displayMeals, isRecommendedSource]
	);
	const recommendedFoodTagOptions = useMemo<TFoodTagId[]>(() => {
		void catalogLocalizationRevision;
		const tags = new Set<TFoodTagId>();
		activeRecommendedSetMeals.forEach(({ meal }) => {
			if (meal.order.foodTag !== null) {
				tags.add(meal.order.foodTag);
			}
		});

		return [...tags].sort(compareFoodTagLabels);
	}, [activeRecommendedSetMeals, catalogLocalizationRevision]);
	const recommendedBeverageTagOptions = useMemo<TBeverageTagId[]>(() => {
		const tags = new Set<TBeverageTagId>();
		activeRecommendedSetMeals.forEach(({ meal }) => {
			if (meal.order.beverageTag !== null) {
				tags.add(meal.order.beverageTag);
			}
		});

		return [...tags].sort(numberSort);
	}, [activeRecommendedSetMeals]);
	const recommendedFoodTagSelectItems = useMemo(() => {
		void catalogLocalizationRevision;

		return [
			{
				label: t('plans.filters.allFood'),
				value: RECOMMENDED_FILTER_ALL_KEY,
			},
			...recommendedFoodTagOptions.map((tag) => ({
				label: getFoodTagLabel(tag),
				value: tag.toString(),
			})),
		];
	}, [catalogLocalizationRevision, recommendedFoodTagOptions, t]);
	const recommendedBeverageTagSelectItems = useMemo(() => {
		void catalogLocalizationRevision;

		return [
			{
				label: t('plans.filters.allBeverage'),
				value: RECOMMENDED_FILTER_ALL_KEY,
			},
			...recommendedBeverageTagOptions.map((tag) => ({
				label: getBeverageTagLabel(tag),
				value: tag.toString(),
			})),
		];
	}, [catalogLocalizationRevision, recommendedBeverageTagOptions, t]);
	const recommendedBeverageTagByKey = useMemo<
		ReadonlyMap<string, TBeverageTagId | null>
	>(
		() =>
			new Map<string, TBeverageTagId | null>([
				[RECOMMENDED_FILTER_ALL_KEY, null],
				...recommendedBeverageTagOptions.map(
					(tag) => [tag.toString(), tag] as const
				),
			]),
		[recommendedBeverageTagOptions]
	);
	const recommendedFoodTagByKey = useMemo<
		ReadonlyMap<string, TFoodTagId | null>
	>(
		() =>
			new Map<string, TFoodTagId | null>([
				[RECOMMENDED_FILTER_ALL_KEY, null],
				...recommendedFoodTagOptions.map(
					(tag) => [tag.toString(), tag] as const
				),
			]),
		[recommendedFoodTagOptions]
	);
	const selectedRecommendedFoodTagKeys = useMemo(
		() =>
			new Set([
				selectedRecommendedFoodTag?.toString() ??
					RECOMMENDED_FILTER_ALL_KEY,
			]),
		[selectedRecommendedFoodTag]
	);
	const selectedRecommendedBeverageTagKeys = useMemo(
		() =>
			new Set([
				selectedRecommendedBeverageTag?.toString() ??
					RECOMMENDED_FILTER_ALL_KEY,
			]),
		[selectedRecommendedBeverageTag]
	);
	const recommendedSetSelectItems = useMemo(
		() =>
			availableRecommendedSetIndexes.map((index) => ({
				label: t('plans.guest.presetLabel', { number: index + 1 }),
				value: index.toString(),
			})),
		[availableRecommendedSetIndexes, t]
	);
	const recommendedSetByKey = useMemo<ReadonlyMap<string, number>>(
		() =>
			new Map(
				availableRecommendedSetIndexes.map((index) => [
					index.toString(),
					index,
				])
			),
		[availableRecommendedSetIndexes]
	);
	const selectedRecommendedSetKeys = useMemo(
		() => new Set([activeRecommendedSetIndex.toString()]),
		[activeRecommendedSetIndex]
	);
	const cardClassNames = useMemo(
		() => ({
			base: cn(
				'cursor-pointer rounded-small border border-default-200/80 bg-content1/65 p-3 text-left shadow-small ring-1 ring-default-100/60 transition-all data-[pressed=true]:!scale-100 data-[pressed=true]:!transform-none data-[hover=true]:border-default-300/80 data-[hover=true]:bg-content1/75 motion-reduce:transition-none md:p-3.5 dark:bg-content1/30 dark:ring-default-50/10 dark:data-[hover=true]:bg-content1/35',
				{ 'backdrop-blur': isHighAppearance }
			),
		}),
		[isHighAppearance]
	);
	const collapseTransition = useMemo(
		() => ({ duration: isReducedMotion ? 0 : MOTION_DURATION_S.base }),
		[isReducedMotion]
	);
	const recommendedStatusNoticeTransition = useMemo(
		() => ({
			duration: isReducedMotion ? 0 : MOTION_DURATION_S.fast,
			ease: MOTION_EASE.standard,
		}),
		[isReducedMotion]
	);
	const recommendedSelectPopoverProps = useMemo(
		() => ({ ...popoverPortalProps, shouldCloseOnScroll: false }),
		[popoverPortalProps]
	);
	const isRecommendedFilterActive =
		selectedRecommendedFoodTag !== null ||
		selectedRecommendedBeverageTag !== null;
	const filteredDisplayMeals = useMemo(
		() =>
			isRecommendedSource
				? activeRecommendedSetMeals.filter(
						({ meal }) =>
							(selectedRecommendedFoodTag === null ||
								meal.order.foodTag ===
									selectedRecommendedFoodTag) &&
							(selectedRecommendedBeverageTag === null ||
								meal.order.beverageTag ===
									selectedRecommendedBeverageTag)
					)
				: displayMeals,
		[
			activeRecommendedSetMeals,
			displayMeals,
			isRecommendedSource,
			selectedRecommendedBeverageTag,
			selectedRecommendedFoodTag,
		]
	);
	const renderedRecommendedMealCount =
		isRecommendedSource &&
		isExpanded &&
		!checkLengthEmpty(filteredDisplayMeals)
			? Math.max(
					recommendedRenderCount,
					Math.min(
						DRAWER_RECOMMENDED_MEAL_RENDER_BATCH_SIZE,
						filteredDisplayMeals.length
					)
				)
			: recommendedRenderCount;
	const renderedMeals = isRecommendedSource
		? filteredDisplayMeals.slice(0, renderedRecommendedMealCount)
		: filteredDisplayMeals;
	const hasVisibleResults = isExpanded && !checkLengthEmpty(renderedMeals);
	const shouldMeterRecommendations =
		isRecommendedSource && isExpanded && !checkLengthEmpty(renderedMeals);
	const hasProtectedRecommendations =
		shouldMeterRecommendations &&
		renderedMeals.length > recommendedGateVisibleCount;
	const [setCardRef, isCardVisible] = useElementVisibility(
		cardRef,
		shouldMeterRecommendations
	);
	const isRecommendedMealsPending =
		isRecommendedSource &&
		isExpanded &&
		isRecommendedMealsLoading &&
		checkLengthEmpty(displayMeals);

	useEffect(() => {
		onVisibleResultsChange(group.specialGuest, hasVisibleResults);
		return () => {
			onVisibleResultsChange(group.specialGuest, false);
		};
	}, [group.specialGuest, hasVisibleResults, onVisibleResultsChange]);

	useLayoutEffect(() => {
		if (!shouldMeterRecommendations || !hasProtectedRecommendations) {
			handledGateRequestRef.current = null;
			preparedGateRequestRef.current = null;
			if (isRecommendedSource && !checkLengthEmpty(displayMeals)) {
				prepareLoginGate();
			} else {
				bypassLoginGate();
			}
			return;
		}
		const continuationKey = `${recommendationSessionKey}:${group.specialGuest}`;
		if (
			!isCardVisible &&
			handledGateRequestRef.current !== continuationKey &&
			preparedGateRequestRef.current !== continuationKey
		) {
			preparedGateRequestRef.current = continuationKey;
			prepareLoginGate();
		}
	}, [
		bypassLoginGate,
		displayMeals,
		group.specialGuest,
		hasProtectedRecommendations,
		isCardVisible,
		isRecommendedSource,
		prepareLoginGate,
		recommendationSessionKey,
		shouldMeterRecommendations,
	]);

	useLayoutEffect(() => {
		if (
			!shouldMeterRecommendations ||
			document.visibilityState !== 'visible' ||
			!isDocumentVisible ||
			!isCardVisible
		) {
			return;
		}
		const continuationKey = `${recommendationSessionKey}:${group.specialGuest}`;
		if (handledGateRequestRef.current === continuationKey) {
			return;
		}
		handledGateRequestRef.current = continuationKey;
		preparedGateRequestRef.current = null;
		const shouldCount = !countedPlanGroupKeys.has(continuationKey);
		const result = requestLoginGate({ continuationKey, shouldCount });
		if (shouldCount && result?.didCountEvent === true) {
			countedPlanGroupKeys.add(continuationKey);
		}
	}, [
		group.specialGuest,
		hasProtectedRecommendations,
		isCardVisible,
		isDocumentVisible,
		recommendationSessionKey,
		requestLoginGate,
		shouldMeterRecommendations,
	]);

	const recommendedStatusNotice = isRecommendedMealsLoading
		? {
				className: 'text-foreground-500',
				text: t(
					SPECIAL_GUEST_PLAN_RECOMMENDATION_MESSAGE_KEYS.loadingMore
				),
			}
		: isRecommendedMealsError
			? {
					className: 'text-danger-600',
					text: t(
						SPECIAL_GUEST_PLAN_RECOMMENDATION_MESSAGE_KEYS.partialFailure
					),
				}
			: null;
	const mealCountLabel = isRecommendedSource
		? checkLengthEmpty(displayMeals)
			? isRecommendedMealsPending
				? t(SPECIAL_GUEST_PLAN_RECOMMENDATION_MESSAGE_KEYS.pending)
				: isRecommendedMealsError
					? t(SPECIAL_GUEST_PLAN_RECOMMENDATION_MESSAGE_KEYS.failed)
					: isRecommendedMealsComplete
						? t('plans.guest.countZero')
						: t(
								SPECIAL_GUEST_PLAN_RECOMMENDATION_MESSAGE_KEYS.automatic
							)
			: isRecommendedFilterActive
				? t('plans.guest.countFiltered', {
						filtered: filteredDisplayMeals.length,
						total: activeRecommendedSetMeals.length,
					})
				: t('plans.guest.count', {
						count: activeRecommendedSetMeals.length,
					})
		: t('plans.guest.count', { count: group.visibleMealCount });

	useEffect(() => {
		if (!isRecommendedSource) {
			setRecommendedRenderCount(0);
			setSelectedRecommendedFoodTag(null);
			setSelectedRecommendedBeverageTag(null);
			setActiveRecommendedSetIndex(0);
		}
	}, [isRecommendedSource]);

	useEffect(() => {
		if (!isRecommendedSource || checkLengthEmpty(displayMeals)) {
			return;
		}

		if (
			!availableRecommendedSetIndexes.includes(activeRecommendedSetIndex)
		) {
			setRecommendedRenderCount(0);
			setActiveRecommendedSetIndex(
				availableRecommendedSetIndexes[0] ?? 0
			);
		}
	}, [
		activeRecommendedSetIndex,
		availableRecommendedSetIndexes,
		displayMeals,
		isRecommendedSource,
	]);

	useEffect(() => {
		if (
			selectedRecommendedFoodTag !== null &&
			!recommendedFoodTagOptions.includes(selectedRecommendedFoodTag)
		) {
			setRecommendedRenderCount(0);
			setSelectedRecommendedFoodTag(null);
		}
		if (
			selectedRecommendedBeverageTag !== null &&
			!recommendedBeverageTagOptions.includes(
				selectedRecommendedBeverageTag
			)
		) {
			setRecommendedRenderCount(0);
			setSelectedRecommendedBeverageTag(null);
		}
	}, [
		recommendedBeverageTagOptions,
		recommendedFoodTagOptions,
		selectedRecommendedBeverageTag,
		selectedRecommendedFoodTag,
	]);

	useEffect(() => {
		if (!isRecommendedSource || !isExpanded) {
			setRecommendedRenderCount(0);
			return;
		}
		if (checkLengthEmpty(filteredDisplayMeals)) {
			setRecommendedRenderCount(0);
			return;
		}

		let timer: ReturnType<typeof setTimeout> | null = null;
		let nextRenderCount = Math.min(
			Math.max(
				recommendedRenderCount,
				DRAWER_RECOMMENDED_MEAL_RENDER_BATCH_SIZE
			),
			filteredDisplayMeals.length
		);

		setRecommendedRenderCount(nextRenderCount);

		const renderNextBatch = () => {
			nextRenderCount = Math.min(
				nextRenderCount + DRAWER_RECOMMENDED_MEAL_RENDER_BATCH_SIZE,
				filteredDisplayMeals.length
			);
			setRecommendedRenderCount(nextRenderCount);

			if (nextRenderCount < filteredDisplayMeals.length) {
				timer = setTimeout(renderNextBatch, 0);
			}
		};

		if (nextRenderCount < filteredDisplayMeals.length) {
			timer = setTimeout(renderNextBatch, 0);
		}

		return () => {
			if (timer !== null) {
				clearTimeout(timer);
			}
		};
	}, [
		filteredDisplayMeals,
		isExpanded,
		isRecommendedSource,
		recommendedRenderCount,
	]);

	const handleRecommendedFoodTagFilterChange = useCallback(
		(selection: Selection) => {
			const values = selectionToKnownValues(
				selection,
				recommendedFoodTagByKey
			);
			if (values !== null) {
				trackEvent(
					trackEvent.category.click,
					'specialGuestPlans.resultFilter.change',
					`foodTag:${values[0] ?? 'all'}`
				);
				setRecommendedRenderCount(0);
				setSelectedRecommendedFoodTag(values[0] ?? null);
			}
		},
		[recommendedFoodTagByKey]
	);

	const handleRecommendedBeverageTagFilterChange = useCallback(
		(selection: Selection) => {
			const values = selectionToKnownValues(
				selection,
				recommendedBeverageTagByKey
			);
			if (values !== null) {
				trackEvent(
					trackEvent.category.click,
					'specialGuestPlans.resultFilter.change',
					`beverageTag:${values[0] ?? 'all'}`
				);
				setRecommendedRenderCount(0);
				setSelectedRecommendedBeverageTag(values[0] ?? null);
			}
		},
		[recommendedBeverageTagByKey]
	);

	const handleRecommendedSetChange = useCallback(
		(selection: Selection) => {
			const [value] =
				selectionToKnownValues(selection, recommendedSetByKey) ?? [];
			if (value === undefined) {
				return;
			}

			trackEvent(
				trackEvent.category.click,
				'specialGuestPlans.resultFilter.change',
				`set:${value}`
			);
			setRecommendedRenderCount(0);
			setActiveRecommendedSetIndex(value);
		},
		[recommendedSetByKey]
	);

	return (
		<LoginGateSurface access={loginGateAccess}>
			<Card
				as="div"
				ref={setCardRef}
				disableAnimation
				disableRipple
				fullWidth
				isPressable
				onPress={(event) => {
					if (isGuestGroupToggleGuarded()) {
						return;
					}

					if (
						isSpecialGuestPlanInteractiveTarget(
							event.target,
							cardRef.current
						)
					) {
						return;
					}

					onToggleExpanded(group.specialGuest);
				}}
				classNames={cardClassNames}
			>
				<header className="flex items-center justify-between gap-2">
					<div className="flex min-w-0 flex-1 items-center gap-2">
						<Sprite
							className="shrink-0 rounded-full"
							recordId={group.specialGuest}
							size={1.8}
							target="special_guest"
						/>
						<div className="min-w-0">
							<h3 className="truncate text-base font-semibold">
								{specialGuestName}
							</h3>
							<p className="truncate text-tiny text-foreground-500">
								{group.specialGuestMaps
									.map((map) => getMapLabel(map))
									.join(' / ')}
							</p>
						</div>
					</div>
					<div className="flex shrink-0 flex-nowrap items-center gap-2">
						<span className="whitespace-nowrap rounded-small bg-default-100/70 px-2 py-1 text-small tabular-nums text-foreground-600 dark:bg-default-50/10">
							{mealCountLabel}
						</span>
						<Tooltip showArrow content={t('plans.guest.viewGuest')}>
							<FontAwesomeIconButton
								icon={faArrowRight}
								size="sm"
								variant="light"
								aria-label={t('plans.guest.viewGuestAria', {
									name: specialGuestName,
								})}
								onPress={() => {
									onOpenGuest(group.specialGuest);
								}}
							/>
						</Tooltip>
						<Tooltip
							showArrow
							content={
								isExpanded
									? t('plans.guest.collapseMeals')
									: t('plans.guest.expandMeals')
							}
						>
							<Button
								isIconOnly
								radius="full"
								size="sm"
								variant="light"
								aria-expanded={isExpanded}
								aria-label={t(
									isExpanded
										? 'plans.guest.collapseAria'
										: 'plans.guest.expandAria',
									{ name: specialGuestName }
								)}
								onPress={() => {
									onToggleExpanded(group.specialGuest);
								}}
							>
								<FontAwesomeIcon
									className={cn(
										'transition-transform duration-100 ease-linear motion-reduce:transition-none',
										isExpanded && 'rotate-180'
									)}
									icon={faChevronDown}
									size="lg"
								/>
							</Button>
						</Tooltip>
					</div>
				</header>
				<AnimatePresence initial={false}>
					{isExpanded && (
						<motion.div
							animate={COLLAPSE_ANIMATE}
							exit={COLLAPSE_HIDDEN}
							initial={COLLAPSE_HIDDEN}
							transition={collapseTransition}
						>
							<div className="pt-3">
								{isRecommendedSource &&
									!checkLengthEmpty(displayMeals) && (
										<div
											data-customer-rare-plan-interactive="true"
											className={cn(
												'mb-2 grid grid-cols-1 gap-2',
												recommendedRowClass
											)}
										>
											<Select
												disallowEmptySelection
												isDisabled={
													availableRecommendedSetIndexes.length <=
													1
												}
												items={
													recommendedSetSelectItems
												}
												label={t(
													'plans.guest.recommendedPresetLabel'
												)}
												selectedKeys={
													selectedRecommendedSetKeys
												}
												selectionMode="single"
												size="sm"
												onSelectionChange={
													handleRecommendedSetChange
												}
												popoverProps={
													recommendedSelectPopoverProps
												}
												classNames={
													RECOMMENDED_SELECT_CLASS_NAMES
												}
											>
												{({ label, value }) => (
													<SelectItem key={value}>
														{label}
													</SelectItem>
												)}
											</Select>
											<Select
												disallowEmptySelection
												items={
													recommendedFoodTagSelectItems
												}
												label={t(
													'plans.guest.foodRequirementLabel'
												)}
												selectedKeys={
													selectedRecommendedFoodTagKeys
												}
												selectionMode="single"
												size="sm"
												onSelectionChange={
													handleRecommendedFoodTagFilterChange
												}
												popoverProps={
													recommendedSelectPopoverProps
												}
												classNames={
													RECOMMENDED_SELECT_CLASS_NAMES
												}
											>
												{({ label, value }) => (
													<SelectItem key={value}>
														{label}
													</SelectItem>
												)}
											</Select>
											<Select
												disallowEmptySelection
												items={
													recommendedBeverageTagSelectItems
												}
												label={t(
													'plans.guest.beverageRequirementLabel'
												)}
												selectedKeys={
													selectedRecommendedBeverageTagKeys
												}
												selectionMode="single"
												size="sm"
												onSelectionChange={
													handleRecommendedBeverageTagFilterChange
												}
												popoverProps={
													recommendedSelectPopoverProps
												}
												classNames={
													RECOMMENDED_SELECT_CLASS_NAMES
												}
											>
												{({ label, value }) => (
													<SelectItem key={value}>
														{label}
													</SelectItem>
												)}
											</Select>
										</div>
									)}
								{isRecommendedMealsPending ? (
									<Placeholder className="rounded-small border border-dashed border-default-200/80 bg-background/35 px-3 py-5 text-small dark:bg-default-50/5">
										{t(
											SPECIAL_GUEST_PLAN_RECOMMENDATION_MESSAGE_KEYS.loading
										)}
									</Placeholder>
								) : isRecommendedMealsError &&
								  checkLengthEmpty(filteredDisplayMeals) ? (
									<Placeholder className="rounded-small border border-dashed border-default-200/80 bg-background/35 px-3 py-5 text-small dark:bg-default-50/5">
										{t(
											SPECIAL_GUEST_PLAN_RECOMMENDATION_MESSAGE_KEYS.totalFailure
										)}
									</Placeholder>
								) : checkLengthEmpty(filteredDisplayMeals) ? (
									<Placeholder className="space-y-3 rounded-small border border-dashed border-default-200/80 bg-background/35 px-3 py-5 text-small dark:bg-default-50/5">
										{group.mealSource === 'recommended' ? (
											<p>
												{isRecommendedFilterActive
													? isRecommendedMealsComplete
														? t(
																SPECIAL_GUEST_PLAN_RECOMMENDATION_MESSAGE_KEYS.filteredEmpty
															)
														: t(
																SPECIAL_GUEST_PLAN_RECOMMENDATION_MESSAGE_KEYS.filteredPending
															)
													: t(
															SPECIAL_GUEST_PLAN_RECOMMENDATION_MESSAGE_KEYS.noMatch
														)}
											</p>
										) : (
											<>
												<p>
													{t(
														'plans.guest.noCustomMeals'
													)}
												</p>
												<Button
													color="primary"
													size="sm"
													variant="flat"
													startContent={
														<FontAwesomeIcon
															icon={faPlus}
														/>
													}
													onPress={() => {
														onCreateMeal(
															group.specialGuest
														);
													}}
												>
													{t('plans.guest.goPlan')}
												</Button>
											</>
										)}
									</Placeholder>
								) : (
									<>
										<AnimatePresence initial={false}>
											{recommendedStatusNotice !==
												null && (
												<motion.div
													key="recommended-status-notice"
													animate={
														RECOMMENDED_STATUS_NOTICE_ANIMATE
													}
													exit={
														RECOMMENDED_STATUS_NOTICE_HIDDEN
													}
													initial={
														RECOMMENDED_STATUS_NOTICE_HIDDEN
													}
													transition={
														recommendedStatusNoticeTransition
													}
													className="overflow-hidden"
												>
													<p
														className={cn(
															'pb-2 text-tiny',
															recommendedStatusNotice.className
														)}
														aria-live="polite"
													>
														{
															recommendedStatusNotice.text
														}
													</p>
												</motion.div>
											)}
										</AnimatePresence>
										<div
											className={getDrawerMealGridClassName(
												{ isControlsCollapsed }
											)}
										>
											<LoginGateList
												countKind="recommendations"
												items={renderedMeals}
												maxBlurredItems={
													recommendedGatePreviewCount
												}
												maxHeight="none"
												overlay={
													<LoginGatePrompt
														count={{
															kind: 'recommendations',
															value:
																filteredDisplayMeals.length -
																recommendedGateVisibleCount,
														}}
														moduleKey="recommendation.specialGuestPlans"
														variant="card"
													/>
												}
												blurClassName="col-span-full"
												blurContentClassName={getDrawerMealGridClassName(
													{ isControlsCollapsed }
												)}
												visibleCount={
													recommendedGateVisibleCount
												}
												renderItem={(meal) => (
													<MealRow
														key={`${group.specialGuest}:${meal.source}:${meal.dataIndex ?? meal.visibleIndex}`}
														meal={meal}
														onOpenBeverage={
															onOpenBeverage
														}
														onOpenCooker={
															onOpenCooker
														}
														onOpenIngredient={
															onOpenIngredient
														}
														onOpenFood={onOpenFood}
														popoverPortalProps={
															popoverPortalProps
														}
														specialGuest={
															group.specialGuest
														}
													/>
												)}
											/>
										</div>
									</>
								)}
							</div>
						</motion.div>
					)}
				</AnimatePresence>
			</Card>
		</LoginGateSurface>
	);
});
