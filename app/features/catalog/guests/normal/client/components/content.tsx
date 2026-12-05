'use client';

import { Tab, Tabs } from '@heroui/tabs';
import { cn } from '@heroui/theme';
import { useRouter } from 'next/navigation';
import { type Key, memo, useCallback, useEffect, useMemo, useRef } from 'react';

import { useDesignPreferences } from '@/design/preferences/DesignPreferencesContext';
import FadeMotionDiv from '@/design/ui/components/fadeMotionDiv';
import Loading from '@/design/ui/components/loading';
import Placeholder from '@/design/ui/components/placeholder';
import { useBreakpoint } from '@/design/ui/hooks/useBreakpoint';
import { useReducedMotion } from '@/design/ui/hooks/useReducedMotion';

import { type IngredientCatalog } from '@/domain/catalog/food/IngredientCatalog';
import { type NormalGuestCatalog } from '@/domain/catalog/guests/NormalGuestCatalog';
import { compareMapCanonicalOrder } from '@/domain/places/mapOrdering';

import { trackEvent } from '@/features/analytics/client/trackEvent';
import { appShellMessages } from '@/features/appShell/client/messages';
import { usePathname } from '@/features/appShell/client/navigation/usePathname';
import { normalGuestStore } from '@/features/catalog/guests/normal/client/state/store';
import GuestTabSlider from '@/features/catalog/guests/shared/client/components/guestTabSlider';
import { useGuestRouteData } from '@/features/catalog/guests/shared/client/hooks/useGuestRouteData';
import { useIngredientRouteData } from '@/features/catalog/guests/shared/client/hooks/useIngredientRouteData';
import type {
	IGuestTabStyle,
	IIngredientsTabStyle,
	TTab,
} from '@/features/catalog/guests/shared/contracts';
import { catalogGuestsMessages } from '@/features/catalog/guests/shared/messages';
import {
	guestTabStyleMap,
	ingredientTabStyleMap,
	tachieBreakPointMap,
} from '@/features/catalog/guests/shared/presentation/tabLayout';
import { resolveGuestRouteSegment } from '@/features/catalog/guests/shared/queries/resolveGuestRouteSegment';
import { getClothesTachiePath } from '@/features/catalog/presentation/tachiePaths';
import SideButtonGroup from '@/features/catalog/shared/client/components/SideButtonGroup';
import SideFilterIconButton, {
	type TSelectConfig,
} from '@/features/catalog/shared/client/components/SideFilterIconButton';
import SidePinyinSortIconButton from '@/features/catalog/shared/client/components/SidePinyinSortIconButton';
import Tachie from '@/features/catalog/shared/client/components/Tachie';
import { useCatalogLocalizationReady } from '@/features/catalog/shared/client/localization/useCatalogLocalizationReady';
import type { TItemData } from '@/features/catalog/shared/contracts';
import { type IPinyinSortConfig } from '@/features/catalog/shared/state/pinyinSort';
import { globalStore } from '@/features/preferences/client/state/globalPersistenceStore';
import { useVibrate } from '@/features/preferences/client/useVibrate';

import { checkCompatibility } from '@/infrastructure/browser/compatibility/checkCompatibility';

import { getPathnameWithoutLocalePrefix } from '@/shared/i18n/routeLocales';
import { useI18n } from '@/shared/i18n/useI18n';
import { useDocumentTitle } from '@/shared/react/useDocumentTitle';
import { useHydrated } from '@/shared/react/useHydrated';
import { siteMessages } from '@/shared/site/messages';
import { SITE_METADATA } from '@/shared/site/metadata';
import { checkLengthEmpty } from '@/shared/utilities/collections/check';

import BeverageTabContent from './beverageTabContent';
import FoodTabContent from './foodTabContent';
import GuestCard from './guestCard';
import GuestTabContent from './guestTabContent';
import IngredientTabContent from './ingredientTabContent';
import ResultCard from './resultCard';
import SavedMealCard from './savedMealCard';

const { enName } = SITE_METADATA;
const GUEST_TAB_BY_KEY: ReadonlyMap<Key, TTab> = new Map([
	['beverage', 'beverage'],
	['food', 'food'],
	['guest', 'guest'],
	['ingredient', 'ingredient'],
]);

interface INormalGuestTabsProps {
	isGuestSelected: boolean;
	isHighAppearance: boolean;
	isMealSelected: boolean;
	isReducedMotion: boolean;
	onSelectionChange: (key: Key) => void;
	selectedKey: TTab;
}

const NormalGuestTabs = memo<INormalGuestTabsProps>(function NormalGuestTabs({
	isGuestSelected,
	isHighAppearance,
	isMealSelected,
	isReducedMotion,
	onSelectionChange,
	selectedKey,
}) {
	const { t: tAppShell } = useI18n(appShellMessages);
	const { t } = useI18n(catalogGuestsMessages);

	const disableAnimation =
		isReducedMotion || !checkCompatibility().largeSlidingPanelAnimation;
	const classNames = useMemo(
		() => ({
			tab: cn(
				'data-[hover=true]:!opacity-100 data-[hover-unselected=true]:brightness-95 data-[pressed=true]:!brightness-90',
				isHighAppearance
					? 'data-[hover-unselected=true]:bg-default-200/40 data-[pressed=true]:!bg-default-200/40'
					: 'data-[hover-unselected=true]:bg-default-200 data-[pressed=true]:!bg-default-200',
				disableAnimation
					? 'data-[selected=true]:bg-background data-[selected=true]:text-default-foreground dark:data-[selected=true]:bg-default dark:data-[selected=true]:text-foreground'
					: 'transition'
			),
			tabList: cn('grid grid-cols-4 bg-default/40', {
				'backdrop-blur': isHighAppearance,
			}),
		}),
		[disableAnimation, isHighAppearance]
	);

	return (
		<Tabs
			fullWidth
			destroyInactiveTabPanel
			disableAnimation={disableAnimation}
			size="sm"
			selectedKey={selectedKey}
			onSelectionChange={onSelectionChange}
			classNames={classNames}
		>
			<Tab key="guest" title={t('guests.tab.normalGuest')} />
			<Tab
				isDisabled={!isGuestSelected}
				key="food"
				title={tAppShell('appShell.nav.foods')}
			/>
			<Tab
				isDisabled={!isGuestSelected}
				key="beverage"
				title={tAppShell('appShell.nav.beverages')}
			/>
			<Tab
				isDisabled={!isMealSelected}
				key="ingredient"
				title={tAppShell('appShell.nav.ingredients')}
			/>
		</Tabs>
	);
});

interface INormalGuestTabContentProps {
	currentMealSelected: boolean;
	currentNormalGuestSelected: boolean;
	guestSortedData: TItemData<NormalGuestCatalog>;
	guestTabStyle: IGuestTabStyle;
	heightKey: string;
	ingredientSortedData: TItemData<IngredientCatalog>;
	ingredientTabStyle: IIngredientsTabStyle;
	isHighAppearance: boolean;
	isReducedMotion: boolean;
}

const NormalGuestTabContent = memo<INormalGuestTabContentProps>(
	function NormalGuestTabContent({
		currentMealSelected,
		currentNormalGuestSelected,
		guestSortedData,
		guestTabStyle,
		heightKey,
		ingredientSortedData,
		ingredientTabStyle,
		isHighAppearance,
		isReducedMotion,
	}) {
		const vibrate = useVibrate();
		const selectedTabKey = normalGuestStore.shared.tab.use();
		const handleTabSelectionChange = useCallback(
			(key: Key) => {
				const nextTabKey = GUEST_TAB_BY_KEY.get(key);
				if (nextTabKey === undefined) {
					return;
				}
				vibrate(nextTabKey !== selectedTabKey);
				if (nextTabKey !== selectedTabKey) {
					trackEvent(
						trackEvent.category.click,
						'catalog.tab.change',
						`normal:${nextTabKey}`
					);
				}
				normalGuestStore.onTabSelectionChange(nextTabKey);
			},
			[selectedTabKey, vibrate]
		);

		return (
			<>
				<NormalGuestTabs
					isGuestSelected={currentNormalGuestSelected}
					isHighAppearance={isHighAppearance}
					isMealSelected={currentMealSelected}
					isReducedMotion={isReducedMotion}
					onSelectionChange={handleTabSelectionChange}
					selectedKey={selectedTabKey}
				/>
				<GuestTabSlider
					heightKey={heightKey}
					selectedTabKey={selectedTabKey}
				>
					<div className="relative flex flex-col px-1 py-3">
						<GuestTabContent
							guestTabStyle={guestTabStyle}
							isVisible={selectedTabKey === 'guest'}
							sortedData={guestSortedData}
						/>
					</div>
					<div className="px-1 py-3">
						<FoodTabContent />
					</div>
					<div className="px-1 py-3">
						<BeverageTabContent />
					</div>
					<div className="px-0 py-3">
						<IngredientTabContent
							ingredientTabStyle={ingredientTabStyle}
							sortedData={ingredientSortedData}
						/>
					</div>
				</GuestTabSlider>
			</>
		);
	}
);

interface INormalGuestIngredientSideButtonGroupProps {
	className: string;
	isEmpty: boolean;
	isVisible: boolean;
	pinyinSortConfig: IPinyinSortConfig;
	selectConfig: TSelectConfig;
}

const NormalGuestIngredientSideButtonGroup =
	memo<INormalGuestIngredientSideButtonGroupProps>(
		function NormalGuestIngredientSideButtonGroup({
			className,
			isEmpty,
			isVisible,
			pinyinSortConfig,
			selectConfig,
		}) {
			const isIngredientTabSelected =
				normalGuestStore.shared.tab.use() === 'ingredient';

			return (
				<SideButtonGroup
					className={cn('xl:left-6', className, {
						'!block': isIngredientTabSelected && isEmpty,
						'!hidden': !isVisible,
					})}
				>
					<SidePinyinSortIconButton
						pinyinSortConfig={pinyinSortConfig}
					/>
					<SideFilterIconButton selectConfig={selectConfig} />
				</SideButtonGroup>
			);
		}
	);

export default function Content() {
	const isLocalizationReady = useCatalogLocalizationReady();
	const isMounted = useHydrated();
	const { t } = useI18n(catalogGuestsMessages);
	const { t: tAppShell } = useI18n(appShellMessages);
	const { t: tSite } = useI18n(siteMessages);
	const { pathname } = usePathname();
	const router = useRouter();

	const [, , routeGuestSegment] =
		getPathnameWithoutLocalePrefix(pathname).split('/');
	const normalGuestCatalog = normalGuestStore.instances.guest.get();
	const routeGuest = resolveGuestRouteSegment({
		catalog: normalGuestCatalog,
		value: routeGuestSegment,
	});
	const resolvedRouteGuest = routeGuest?.id ?? null;
	const routeGuestName =
		routeGuest === null
			? null
			: normalGuestCatalog.getDisplayPropsById(routeGuest.id, 'name');
	const hasGuestPath =
		routeGuestSegment !== undefined && routeGuestSegment !== '';
	const siteName = tSite('site.name');
	const siteTitle =
		siteName === enName ? siteName : `${siteName} - ${enName}`;
	const title = `${
		routeGuestName === null ? '' : `${routeGuestName} | `
	}${tAppShell('appShell.nav.normalGuests')} | ${siteTitle}`;

	useDocumentTitle(title, '/normal-guests', isLocalizationReady);

	useEffect(() => {
		normalGuestStore.shared.guest.id.set(resolvedRouteGuest);
	}, [resolvedRouteGuest]);

	const { breakpoint } = useBreakpoint(tachieBreakPointMap, 'noTachie');
	const { isHighAppearance } = useDesignPreferences();
	const isReducedMotion = useReducedMotion();

	const isShowTachie = globalStore.persistence.tachie.use();

	const currentNormalGuest = normalGuestStore.shared.guest.id.use();
	const currentMealFood = normalGuestStore.shared.recipe.data.use();

	const isFirstRendering = useRef(true);
	useEffect(() => {
		if (hasGuestPath && resolvedRouteGuest === null) {
			router.replace('/normal-guests');
			return;
		}
		if (isFirstRendering.current) {
			isFirstRendering.current = false;
			return;
		}
		if (currentNormalGuest === null) {
			router.replace('/normal-guests');
		}
	}, [currentNormalGuest, hasGuestPath, resolvedRouteGuest, router]);

	const { guestSortedData } = useGuestRouteData(
		normalGuestCatalog,
		normalGuestStore
	);

	const availableGuestAvailabilityDlcs =
		normalGuestStore.availableGuestAvailabilityDlcs.use();
	const availableGuestMaps = normalGuestStore.availableGuestMaps.use();
	const availableNormalGuests = normalGuestStore.availableNormalGuests.use();

	const canonicalAvailableGuestMaps = useMemo(
		() =>
			[...availableGuestMaps].sort((left, right) =>
				compareMapCanonicalOrder(left.value, right.value)
			),
		[availableGuestMaps]
	);

	const guestPinyinSortState =
		normalGuestStore.persistence.guest.pinyinSortState.use();

	const guestFilterAvailabilityDlcs =
		normalGuestStore.persistence.guest.filters.availabilityDlcs.use();
	const guestFilterMaps =
		normalGuestStore.persistence.guest.filters.places.use();
	const guestFilterNoMaps =
		normalGuestStore.persistence.guest.filters.noPlaces.use();
	const guestFilterIncludes =
		normalGuestStore.persistence.guest.filters.includes.use();
	const guestFilterExcludes =
		normalGuestStore.persistence.guest.filters.excludes.use();

	const guestPinyinSortConfig = useMemo<IPinyinSortConfig>(
		() => ({
			pinyinSortState: guestPinyinSortState,
			setPinyinSortState:
				normalGuestStore.persistence.guest.pinyinSortState.set,
		}),
		[guestPinyinSortState]
	);

	const guestSelectConfig = useMemo<TSelectConfig>(
		() => [
			{
				items: availableGuestAvailabilityDlcs,
				label: t('guests.filter.guestAvailability'),
				selectedKeys: guestFilterAvailabilityDlcs,
				setSelectedKeys:
					normalGuestStore.persistence.guest.filters.availabilityDlcs
						.set,
				valueType: 'dlc',
			},
			{
				items: canonicalAvailableGuestMaps,
				label: t('guests.filter.guestPlacesInclude'),
				selectedKeys: guestFilterMaps,
				setSelectedKeys:
					normalGuestStore.persistence.guest.filters.places.set,
				valueType: 'map',
			},
			{
				items: canonicalAvailableGuestMaps,
				label: t('guests.filter.guestPlacesExclude'),
				selectedKeys: guestFilterNoMaps,
				setSelectedKeys:
					normalGuestStore.persistence.guest.filters.noPlaces.set,
				valueType: 'map',
			},
			{
				items: availableNormalGuests.map(({ id, name }) => ({
					name,
					recordId: id,
					value: id,
				})),
				label: t('guests.filter.guestIncludes'),
				selectedKeys: guestFilterIncludes,
				setSelectedKeys:
					normalGuestStore.persistence.guest.filters.includes.set,
				spriteTarget: 'normal_guest',
			},
			{
				items: availableNormalGuests.map(({ id, name }) => ({
					name,
					recordId: id,
					value: id,
				})),
				label: t('guests.filter.guestExcludes'),
				selectedKeys: guestFilterExcludes,
				setSelectedKeys:
					normalGuestStore.persistence.guest.filters.excludes.set,
				spriteTarget: 'normal_guest',
			},
		],
		[
			availableGuestAvailabilityDlcs,
			availableNormalGuests,
			canonicalAvailableGuestMaps,
			guestFilterAvailabilityDlcs,
			guestFilterExcludes,
			guestFilterIncludes,
			guestFilterNoMaps,
			guestFilterMaps,
			t,
		]
	);

	const guestTabVisibilityState =
		normalGuestStore.persistence.guest.tabVisibility.use();

	const guestTabStyle = guestTabStyleMap[guestTabVisibilityState];

	const isGuestTabFilterVisible =
		normalGuestStore.shared.guest.filterVisibility.use();

	const { ingredientFilteredData, ingredientSortedData } =
		useIngredientRouteData(normalGuestStore);

	const availableIngredientAvailabilityDlcs =
		normalGuestStore.availableIngredientAvailabilityDlcs.use();
	const availableIngredientLevels =
		normalGuestStore.availableIngredientLevels.use();
	const availableIngredientTags =
		normalGuestStore.availableIngredientTags.use();

	const ingredientPinyinSortState =
		normalGuestStore.persistence.ingredient.pinyinSortState.use();

	const ingredientFilterAvailabilityDlcs =
		normalGuestStore.persistence.ingredient.filters.availabilityDlcs.use();
	const ingredientFilterTags =
		normalGuestStore.persistence.ingredient.filters.tags.use();
	const ingredientFilterNoTags =
		normalGuestStore.persistence.ingredient.filters.noTags.use();
	const ingredientFilterLevels =
		normalGuestStore.persistence.ingredient.filters.levels.use();

	const ingredientPinyinSortConfig = useMemo<IPinyinSortConfig>(
		() => ({
			pinyinSortState: ingredientPinyinSortState,
			setPinyinSortState:
				normalGuestStore.persistence.ingredient.pinyinSortState.set,
		}),
		[ingredientPinyinSortState]
	);

	const ingredientSelectConfig = useMemo<TSelectConfig>(
		() => [
			{
				items: availableIngredientAvailabilityDlcs,
				label: t('guests.filter.acquirableAt'),
				selectedKeys: ingredientFilterAvailabilityDlcs,
				setSelectedKeys:
					normalGuestStore.persistence.ingredient.filters
						.availabilityDlcs.set,
				valueType: 'dlc',
			},
			{
				items: availableIngredientTags,
				label: t('guests.filter.ingredientTagsInclude'),
				selectedKeys: ingredientFilterTags,
				setSelectedKeys:
					normalGuestStore.persistence.ingredient.filters.tags.set,
				valueType: 'foodTag',
			},
			{
				items: availableIngredientTags,
				label: t('guests.filter.ingredientTagsExclude'),
				selectedKeys: ingredientFilterNoTags,
				setSelectedKeys:
					normalGuestStore.persistence.ingredient.filters.noTags.set,
				valueType: 'foodTag',
			},
			{
				items: availableIngredientLevels,
				label: t('guests.filter.level'),
				selectedKeys: ingredientFilterLevels,
				setSelectedKeys:
					normalGuestStore.persistence.ingredient.filters.levels.set,
			},
		],
		[
			availableIngredientAvailabilityDlcs,
			availableIngredientLevels,
			availableIngredientTags,
			ingredientFilterAvailabilityDlcs,
			ingredientFilterLevels,
			ingredientFilterNoTags,
			ingredientFilterTags,
			t,
		]
	);

	const ingredientTabVisibilityState =
		normalGuestStore.persistence.ingredient.tabVisibility.use();

	const ingredientTabStyle =
		ingredientTabStyleMap[ingredientTabVisibilityState];

	const isIngredientTabFilterVisible =
		normalGuestStore.shared.ingredient.filterVisibility.use();

	if (!isMounted || !isLocalizationReady) {
		return <Loading />;
	}

	return (
		<div
			className={cn(
				'flex min-h-main-content-pb-0 flex-col gap-4 overflow-auto scrollbar-hide xl:grid xl:grid-cols-2 xl:justify-items-center',
				{
					'md:flex-col-reverse md:justify-end':
						currentNormalGuest !== null,
				}
			)}
		>
			<div className="px-2 xl:w-full xl:px-0 xl:pt-2">
				<NormalGuestTabContent
					currentMealSelected={
						currentNormalGuest !== null && currentMealFood !== null
					}
					currentNormalGuestSelected={currentNormalGuest !== null}
					guestSortedData={guestSortedData}
					guestTabStyle={guestTabStyle}
					heightKey={`${guestTabVisibilityState}:${ingredientTabVisibilityState}`}
					ingredientSortedData={ingredientSortedData}
					ingredientTabStyle={ingredientTabStyle}
					isHighAppearance={isHighAppearance}
					isReducedMotion={isReducedMotion}
				/>
			</div>

			<FadeMotionDiv
				target={currentNormalGuest === null ? 'placeholder' : 'content'}
				variant={
					currentNormalGuest === null ? 'placeholder' : 'content'
				}
				className={cn(
					'flex flex-col gap-4 p-2 pt-0 md:pb-0 md:pt-2 xl:w-full xl:pb-2',
					{ grow: currentNormalGuest === null }
				)}
			>
				{currentNormalGuest === null ? (
					<Placeholder className="pb-5 md:pb-9 xl:pb-0">
						<span
							aria-hidden
							className="image-rendering-pixelated block h-loading w-loading bg-loading"
						/>
						<p>{t('guests.guestPage.selectGuestPrompt')}</p>
					</Placeholder>
				) : (
					<>
						<GuestCard />
						<ResultCard />
						<SavedMealCard />
					</>
				)}
			</FadeMotionDiv>

			<SideButtonGroup
				className={cn(
					'xl:left-6',
					guestTabStyle.classNames.sideButtonGroup,
					{ '!hidden': !isGuestTabFilterVisible }
				)}
			>
				<SidePinyinSortIconButton
					pinyinSortConfig={guestPinyinSortConfig}
				/>
				<SideFilterIconButton selectConfig={guestSelectConfig} />
			</SideButtonGroup>

			<NormalGuestIngredientSideButtonGroup
				className={ingredientTabStyle.classNames.sideButtonGroup}
				isEmpty={checkLengthEmpty(ingredientFilteredData)}
				isVisible={isIngredientTabFilterVisible}
				pinyinSortConfig={ingredientPinyinSortConfig}
				selectConfig={ingredientSelectConfig}
			/>

			{isShowTachie &&
				breakpoint === 'tachie' &&
				currentNormalGuest !== null && (
					<Tachie
						aria-hidden
						alt={normalGuestStore.instances.clothes
							.get()
							.getDisplayPropsById(-2, 'name')}
						src={getClothesTachiePath(-2)}
						width={120}
						className="pointer-events-none fixed bottom-0 right-0 pr-1"
					/>
				)}
		</div>
	);
}
