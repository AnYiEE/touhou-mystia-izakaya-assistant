import { faArrowsRotate, faXmark } from '@fortawesome/free-solid-svg-icons';
import { Divider } from '@heroui/divider';
import { cn } from '@heroui/theme';
import { memo, useCallback, useMemo } from 'react';

import { useDesignPreferences } from '@/design/preferences/DesignPreferencesContext';
import { ratingStyles } from '@/design/theme/styles/rating/ratingStyles';
import Avatar from '@/design/ui/components/avatar';
import Card from '@/design/ui/components/card';
import { CLASSNAME_FOCUS_VISIBLE_OUTLINE } from '@/design/ui/components/constant';
import FontAwesomeIconButton from '@/design/ui/components/fontAwesomeIconButton';
import Popover, {
	PopoverContent,
	PopoverTrigger,
} from '@/design/ui/components/popover';
import Tooltip from '@/design/ui/components/tooltip';

import { getDlcLabel } from '@/domain/availability/localizedLabels';
import { DLC_LABEL_MAP } from '@/domain/availability/messages';
import type { TNormalGuestId } from '@/domain/data/guests/normal/types';
import type { TBeverageTagId, TFoodTagId } from '@/domain/data/tags/types';
import { getEvaluationLabelByKey } from '@/domain/evaluation/localizedLabels';

import { trackEvent } from '@/features/analytics/client/trackEvent';
import { usePathname } from '@/features/appShell/client/navigation/usePathname';
import { normalGuestStore } from '@/features/catalog/guests/normal/client/state/store';
import { createGuestTrackLabel } from '@/features/catalog/guests/shared/client/analytics/guestTrackLabel';
import { GuestCardSiteInfo } from '@/features/catalog/guests/shared/client/components/infoButtonBase';
import RatingAvatarShell from '@/features/catalog/guests/shared/client/components/ratingAvatarShell';
import SlidingSprite from '@/features/catalog/guests/shared/client/components/slidingSprite';
import TagGroup from '@/features/catalog/guests/shared/client/components/tagGroup';
import { catalogGuestsMessages } from '@/features/catalog/guests/shared/messages';
import {
	buildNormalTagTooltip,
	isPopularTrendTag,
} from '@/features/catalog/guests/shared/presentation/buildTagTooltip';
import { getNormalGuestDisplayMeta } from '@/features/catalog/presentation/guestDisplayMeta';
import { NORMAL_GUEST_TAG_STYLE } from '@/features/catalog/presentation/tagStyles';
import Sprite from '@/features/catalog/shared/client/components/Sprite';
import Tags from '@/features/catalog/shared/client/components/Tags';
import {
	compareFoodTagLabels,
	getBeverageTagLabel,
	getFoodTagLabel,
} from '@/features/catalog/shared/client/localization/tagLabels';
import { catalogSharedMessages } from '@/features/catalog/shared/client/messages';
import { globalStore } from '@/features/preferences/client/state/globalPersistenceStore';
import { useVibrate } from '@/features/preferences/client/useVibrate';

import { useI18n } from '@/shared/i18n/useI18n';
import { checkLengthEmpty } from '@/shared/utilities/collections/check';

import InfoButton from './infoButton';

const ALICE_ID = 1002;
const GOBLIN_ID = 12;

function NormalGuestCard() {
	const { isHighAppearance } = useDesignPreferences();
	const { locale, t } = useI18n(catalogGuestsMessages);
	const { t: tShared } = useI18n(catalogSharedMessages);
	const { pushState } = usePathname();
	const vibrate = useVibrate();

	const currentNormalGuest = normalGuestStore.shared.guest.id.use();
	const selectedNormalGuestBeverageTags =
		normalGuestStore.shared.guest.select.beverageTag.use();
	const selectedNormalGuestFoodTags =
		normalGuestStore.shared.guest.select.foodTag.use();
	const currentRating = normalGuestStore.shared.guest.rating.use();

	const currentBeverage = normalGuestStore.shared.beverage.id.use();
	const currentMealFoodData = normalGuestStore.shared.recipe.data.use();
	const currentFoodTagsWithTrend =
		normalGuestStore.shared.recipe.tagsWithTrend.use();

	const isShowTagsTooltip =
		globalStore.persistence.guestCardTagsTooltip.use();

	const beverageCatalog = normalGuestStore.instances.beverage.get();
	const normalGuestCatalog = normalGuestStore.instances.guest.get();

	const hasRating = currentRating !== null;

	const hasSelected =
		currentBeverage !== null ||
		currentMealFoodData !== null ||
		!checkLengthEmpty(selectedNormalGuestBeverageTags) ||
		!checkLengthEmpty(selectedNormalGuestFoodTags);

	const handleBeverageTagPress = useCallback(
		(beverageTag: TBeverageTagId) => {
			vibrate();
			trackEvent(
				trackEvent.category.click,
				'catalog.filter.change',
				`normalGuest:guestBeverageTag:${beverageTag}`
			);
			normalGuestStore.onGuestFilterBeverageTag(beverageTag);
		},
		[vibrate]
	);

	const handleFoodTagPress = useCallback(
		(foodTag: TFoodTagId) => {
			vibrate();
			trackEvent(
				trackEvent.category.click,
				'catalog.filter.change',
				`normalGuest:guestFoodTag:${foodTag}`
			);
			normalGuestStore.onGuestFilterFoodTag(foodTag);
		},
		[vibrate]
	);

	const handleRefreshGuest = useCallback(() => {
		vibrate();
		const currentGuest = normalGuestStore.shared.guest.id.get();
		if (currentGuest !== null) {
			trackEvent(
				trackEvent.category.unselect,
				'catalog.customer.unselect',
				createGuestTrackLabel('normal', currentGuest)
			);
		}
		normalGuestStore.onGuestSelectedChange(null);
		pushState('/normal-guests');
	}, [pushState, vibrate]);

	const handleRefreshSelectedItems = useCallback(
		(guestId: TNormalGuestId) => {
			vibrate();
			trackEvent(
				trackEvent.category.click,
				'catalog.guest.reset',
				createGuestTrackLabel('normal', guestId)
			);
			normalGuestStore.refreshGuestSelectedItems();
		},
		[vibrate]
	);

	const beverageTags = useMemo(
		() =>
			currentBeverage === null
				? ([] as TBeverageTagId[])
				: beverageCatalog.getDisplayPropsById(currentBeverage, 'tags'),
		[beverageCatalog, currentBeverage]
	);

	const avatarRatingContent =
		currentRating === null
			? t('guests.guestCard.pickFoodToRate')
			: getEvaluationLabelByKey(currentRating);

	const avatarRatingColor = hasRating
		? (`${currentRating}-border` as const)
		: undefined;
	const tooltipRatingColor = hasRating ? currentRating : undefined;
	const cardClassNames = useMemo(
		() => ({
			base: cn(
				'!transition motion-reduce:!transition-none',
				{
					'bg-content1/40 backdrop-blur': isHighAppearance,
					'ring-4 ring-opacity-50': hasRating,
				},
				avatarRatingColor !== undefined &&
					ratingStyles[avatarRatingColor]
			),
		}),
		[avatarRatingColor, hasRating, isHighAppearance]
	);
	const avatarClassNames = useMemo(
		() => ({
			base: cn(
				'h-12 w-12 transition motion-reduce:transition-none lg:h-16 lg:w-16',
				{ 'ring-4': hasRating }
			),
			icon: 'inline-table lg:inline-block',
		}),
		[hasRating]
	);

	const getTagTooltip = useCallback(
		(
			type: 'beverageTag' | 'foodTag',
			selectedTags: SelectionSet,
			tag: TBeverageTagId | TFoodTagId,
			tagLabel: string,
			isPopularTrend: boolean
		) =>
			buildNormalTagTooltip(
				{
					isPopularTrend,
					selectedTags: { has: () => selectedTags.has(tag) },
					tag: tagLabel,
					type,
				},
				t
			),
		[t]
	);

	if (currentNormalGuest === null) {
		return null;
	}

	const {
		beverageTags: currentNormalGuestBeverageTags,
		dlc: currentNormalGuestDlc,
		name: currentNormalGuestName,
		positiveTags: currentNormalGuestPositiveTags,
	} = normalGuestCatalog.getDisplayPropsById(currentNormalGuest);
	const {
		hasOtherPlaces,
		mainPlace: currentNormalGuestMainPlace,
		placeContent,
	} = getNormalGuestDisplayMeta(
		normalGuestCatalog,
		currentNormalGuest,
		locale
	);

	const dlcLabel = getDlcLabel(currentNormalGuestDlc);
	const dlcShortLabel =
		currentNormalGuestDlc === 0
			? ''
			: DLC_LABEL_MAP[currentNormalGuestDlc].shortLabel;

	return (
		<Card fullWidth shadow="sm" classNames={cardClassNames}>
			<div className="flex flex-col gap-3 p-4 md:flex-row">
				<div className="flex flex-col justify-evenly gap-2">
					<div className="relative self-center">
						<RatingAvatarShell
							color={tooltipRatingColor}
							content={avatarRatingContent}
							popoverOffset={hasRating ? 13 : 9}
							tooltipOffset={hasRating ? 9 : 5}
							trigger={
								<div className="flex cursor-pointer self-center">
									<PopoverTrigger>
										<div
											role="button"
											tabIndex={0}
											className={cn(
												'flex flex-col items-center gap-2',
												CLASSNAME_FOCUS_VISIBLE_OUTLINE
											)}
										>
											<Avatar
												isBordered={hasRating}
												color={avatarRatingColor}
												radius="full"
												icon={
													<div className="h-16 w-16 overflow-hidden rounded-full">
														<SlidingSprite
															target="normal_guest"
															recordId={
																currentNormalGuest
															}
															size={5.6}
															className="-translate-x-[0.77rem] -translate-y-0.5"
														/>
													</div>
												}
												classNames={avatarClassNames}
											/>
											<span className="whitespace-nowrap text-center font-bold">
												{currentNormalGuestName}
											</span>
										</div>
									</PopoverTrigger>
								</div>
							}
						/>
						<InfoButton />
					</div>
					<div className="whitespace-nowrap text-tiny font-medium text-default-800">
						<p className="flex justify-between gap-10">
							{dlcShortLabel ? (
								<Popover showArrow offset={4}>
									<Tooltip
										showArrow
										content={dlcLabel}
										offset={0}
									>
										<span>
											<PopoverTrigger>
												<span
													role="button"
													tabIndex={0}
													title={dlcLabel}
													className={cn(
														'opacity-100',
														CLASSNAME_FOCUS_VISIBLE_OUTLINE,
														'underline-dotted-linear'
													)}
												>
													{dlcShortLabel}
												</span>
											</PopoverTrigger>
										</span>
									</Tooltip>
									<PopoverContent>{dlcLabel}</PopoverContent>
								</Popover>
							) : (
								<span>{dlcLabel}</span>
							)}
							{(() => {
								const isGoblin =
									currentNormalGuest === GOBLIN_ID;
								const mainPlace = isGoblin
									? t(
											'guests.guestCard.spellCardTransformation'
										)
									: currentNormalGuestMainPlace;
								const otherPlaces = isGoblin ? (
									<span className="inline-flex items-center">
										{tShared('catalog.guestTag.open')}
										<Sprite
											target="special_guest"
											recordId={ALICE_ID}
											size={1.25}
											className="mx-0.5 rounded-full"
										/>
										{t('guests.guestCard.aliceName')}
										{tShared('catalog.guestTag.close')}
										{t('guests.guestCard.rewardSpellCard')}
									</span>
								) : (
									placeContent
								);
								return (
									<Popover
										showArrow
										offset={
											hasOtherPlaces || isGoblin ? 6 : 4
										}
									>
										<Tooltip
											showArrow
											content={otherPlaces}
											offset={2}
										>
											<span className="cursor-pointer">
												<PopoverTrigger>
													<span
														role="button"
														tabIndex={0}
														className={cn(
															CLASSNAME_FOCUS_VISIBLE_OUTLINE,
															{
																'underline-dotted-linear':
																	hasOtherPlaces ||
																	isGoblin,
															}
														)}
													>
														{mainPlace}
													</span>
												</PopoverTrigger>
											</span>
										</Tooltip>
										<PopoverContent>
											{otherPlaces}
										</PopoverContent>
									</Popover>
								);
							})()}
						</p>
					</div>
				</div>
				<Divider className="md:hidden" />
				<Divider orientation="vertical" className="hidden md:block" />
				<div className="flex w-full flex-col justify-evenly gap-3 whitespace-nowrap">
					{!checkLengthEmpty(currentNormalGuestPositiveTags) && (
						<TagGroup>
							{currentNormalGuestPositiveTags
								.toSorted(compareFoodTagLabels)
								.map((tag) => {
									const tagLabel = getFoodTagLabel(tag);
									const isPopularTrend =
										isPopularTrendTag(tag);
									return (
										<Tooltip
											key={tag}
											showArrow
											content={getTagTooltip(
												'foodTag',
												selectedNormalGuestFoodTags,
												tag,
												tagLabel,
												isPopularTrend
											)}
											closeDelay={0}
											delay={500}
											isDisabled={!isShowTagsTooltip}
											size="sm"
										>
											<Tags.Tag
												isButton={!isPopularTrend}
												tag={tagLabel}
												tagStyle={
													NORMAL_GUEST_TAG_STYLE.positive
												}
												tagType="positive"
												onPress={
													isPopularTrend
														? undefined
														: () => {
																handleFoodTagPress(
																	tag
																);
															}
												}
												data-tutorial-food-tag={tag}
												aria-label={`${tagLabel}${
													isPopularTrend
														? t(
																'guests.tagStatus.notOrdered'
															)
														: ''
												}${
													currentFoodTagsWithTrend.includes(
														tag
													)
														? t(
																'guests.tagStatus.satisfied'
															)
														: ''
												}`}
												tabIndex={
													isPopularTrend &&
													isShowTagsTooltip
														? 0
														: undefined
												}
												className={cn(
													'p-1 font-semibold leading-none',
													{
														[CLASSNAME_FOCUS_VISIBLE_OUTLINE]:
															isPopularTrend &&
															isShowTagsTooltip,
														'cursor-not-allowed':
															isPopularTrend,
														'data-[hover=true]:opacity-hover data-[pressed=true]:opacity-hover':
															!isPopularTrend,
														'font-normal opacity-50':
															!currentFoodTagsWithTrend.includes(
																tag
															),
													}
												)}
											/>
										</Tooltip>
									);
								})}
						</TagGroup>
					)}
					{!checkLengthEmpty(currentNormalGuestBeverageTags) && (
						<TagGroup>
							{currentNormalGuestBeverageTags.map((tag) => {
								const tagLabel = getBeverageTagLabel(tag);
								return (
									<Tooltip
										key={tag}
										showArrow
										content={getTagTooltip(
											'beverageTag',
											selectedNormalGuestBeverageTags,
											tag,
											tagLabel,
											false
										)}
										closeDelay={0}
										delay={500}
										isDisabled={!isShowTagsTooltip}
										size="sm"
									>
										<Tags.Tag
											isButton
											tag={tagLabel}
											tagStyle={
												NORMAL_GUEST_TAG_STYLE.beverage
											}
											tagType="positive"
											onPress={() => {
												handleBeverageTagPress(tag);
											}}
											data-tutorial-beverage-tag={tag}
											aria-label={`${tagLabel}${
												beverageTags.includes(tag)
													? t(
															'guests.tagStatus.satisfied'
														)
													: ''
											}`}
											className={cn(
												'p-1 font-semibold leading-none data-[hover=true]:opacity-hover data-[pressed=true]:opacity-hover',
												{
													'font-normal opacity-50':
														!beverageTags.includes(
															tag
														),
												}
											)}
										/>
									</Tooltip>
								);
							})}
						</TagGroup>
					)}
				</div>
				{hasSelected ? (
					<Tooltip
						showArrow
						content={t('guests.guestCard.resetSelection')}
						offset={4}
					>
						<FontAwesomeIconButton
							icon={faArrowsRotate}
							variant="light"
							onPress={() => {
								handleRefreshSelectedItems(currentNormalGuest);
							}}
							aria-label={t('guests.guestCard.resetSelection')}
							className="absolute right-1 top-1 h-4 w-4 min-w-0 text-default-400 data-[hover=true]:bg-transparent data-[pressed=true]:bg-transparent data-[hover=true]:opacity-hover data-[pressed=true]:opacity-hover data-[hover=true]:backdrop-blur-none data-[pressed=true]:backdrop-blur-none"
						/>
					</Tooltip>
				) : (
					<Tooltip
						showArrow
						content={t('guests.guestCard.deselect')}
						offset={4}
					>
						<FontAwesomeIconButton
							icon={faXmark}
							variant="light"
							onPress={handleRefreshGuest}
							aria-label={t('guests.guestCard.deselect')}
							className="absolute right-1 top-1 h-4 w-4 min-w-0 text-default-400 data-[hover=true]:bg-transparent data-[pressed=true]:bg-transparent data-[hover=true]:opacity-hover data-[pressed=true]:opacity-hover data-[hover=true]:backdrop-blur-none data-[pressed=true]:backdrop-blur-none"
						/>
					</Tooltip>
				)}
				<GuestCardSiteInfo />
			</div>
		</Card>
	);
}

export default memo(NormalGuestCard);
