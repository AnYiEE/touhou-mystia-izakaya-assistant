import { faArrowsRotate, faXmark } from '@fortawesome/free-solid-svg-icons';
import { Divider } from '@heroui/divider';
import { cn } from '@heroui/theme';
import { memo, useCallback, useMemo, useState } from 'react';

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
import type { TSpecialGuestId } from '@/domain/data/guests/special/types';
import type { TBeverageTagId, TFoodTagId } from '@/domain/data/tags/types';
import { getEvaluationLabelByKey } from '@/domain/evaluation/localizedLabels';
import { getCollaborationLabel } from '@/domain/labels/localizedCollaborationLabels';

import { trackEvent } from '@/features/analytics/client/trackEvent';
import { usePathname } from '@/features/appShell/client/navigation/usePathname';
import { createGuestTrackLabel } from '@/features/catalog/guests/shared/client/analytics/guestTrackLabel';
import { GuestCardSiteInfo } from '@/features/catalog/guests/shared/client/components/infoButtonBase';
import RatingAvatarShell from '@/features/catalog/guests/shared/client/components/ratingAvatarShell';
import SlidingSprite from '@/features/catalog/guests/shared/client/components/slidingSprite';
import TagGroup from '@/features/catalog/guests/shared/client/components/tagGroup';
import { catalogGuestsMessages } from '@/features/catalog/guests/shared/messages';
import { formatSelectionTip } from '@/features/catalog/guests/shared/presentation/buildSelectionTip';
import {
	buildRareTagTooltip,
	isPopularTrendTag,
} from '@/features/catalog/guests/shared/presentation/buildTagTooltip';
import { specialGuestStore } from '@/features/catalog/guests/special/client/state/store';
import { getSpecialGuestDisplayMeta } from '@/features/catalog/presentation/guestDisplayMeta';
import { SPECIAL_GUEST_TAG_STYLE } from '@/features/catalog/presentation/tagStyles';
import Price from '@/features/catalog/shared/client/components/Price';
import Tags from '@/features/catalog/shared/client/components/Tags';
import {
	compareFoodTagLabels,
	getBeverageTagLabel,
	getFoodTagLabel,
} from '@/features/catalog/shared/client/localization/tagLabels';
import { globalStore } from '@/features/preferences/client/state/globalPersistenceStore';
import { useVibrate } from '@/features/preferences/client/useVibrate';

import { isChineseLocale } from '@/shared/i18n/locale';
import { useI18n } from '@/shared/i18n/useI18n';
import { checkLengthEmpty } from '@/shared/utilities/collections/check';
import { numberSort } from '@/shared/utilities/sort/numberSort';

import InfoButton from './infoButton';

function GuestCard() {
	const { isHighAppearance } = useDesignPreferences();
	const { locale, t } = useI18n(catalogGuestsMessages);
	const { pushState } = usePathname();
	const vibrate = useVibrate();

	const [infoActionContainer, setInfoActionContainer] =
		useState<HTMLDivElement | null>(null);

	const currentSpecialGuest = specialGuestStore.shared.guest.id.use();
	const selectedGuestBeverageTag =
		specialGuestStore.shared.guest.select.beverageTag.use();
	const selectedGuestFoodTags =
		specialGuestStore.shared.guest.select.foodTag.use();
	const currentGuestOrder = specialGuestStore.shared.guest.order.use();
	const currentRating = specialGuestStore.shared.guest.rating.use();
	const hasMystiaCooker =
		specialGuestStore.shared.guest.hasMystiaCooker.use();
	const isDarkMatter = specialGuestStore.shared.guest.isDarkMatter.use();
	const isOrderLinkedFilter =
		specialGuestStore.persistence.guest.orderLinkedFilter.use();
	const isOrderLinkedNavigationSuspended =
		specialGuestStore.shared.tutorial.isOrderLinkedNavigationSuspended.use();
	const isShowTagDescription =
		specialGuestStore.persistence.guest.showTagDescription.use() &&
		isChineseLocale(locale);

	const currentBeverage = specialGuestStore.shared.beverage.id.use();
	const currentMealFood = specialGuestStore.shared.recipe.data.use();
	const currentFoodTagsWithTrend =
		specialGuestStore.shared.recipe.tagsWithTrend.use();
	const unsatisfiedSelectionTip =
		specialGuestStore.unsatisfiedSelectionTip.use();

	const isShowTagsTooltip =
		globalStore.persistence.guestCardTagsTooltip.use();

	const beverageCatalog = specialGuestStore.instances.beverage.get();
	const specialGuestCatalog = specialGuestStore.instances.guest.get();

	const hasRating = currentRating !== null;

	const hasSelected =
		currentGuestOrder.beverageTag !== null ||
		currentGuestOrder.foodTag !== null ||
		currentBeverage !== null ||
		currentMealFood !== null ||
		!checkLengthEmpty(selectedGuestBeverageTag) ||
		!checkLengthEmpty(selectedGuestFoodTags);

	const handleBeverageTagPress = useCallback(
		(tag: TBeverageTagId) => {
			vibrate();
			const isUnselect =
				specialGuestStore.shared.guest.order.beverageTag.get() === tag;
			trackEvent(
				isUnselect
					? trackEvent.category.unselect
					: trackEvent.category.select,
				isUnselect
					? 'catalog.customerTag.unselect'
					: 'catalog.customerTag.select',
				`beverage:${tag}`
			);
			specialGuestStore.onGuestOrderBeverageTag(tag);
			if (isOrderLinkedFilter) {
				specialGuestStore.onGuestFilterBeverageTag(
					tag,
					hasMystiaCooker,
					!isOrderLinkedNavigationSuspended
				);
			}
		},
		[
			hasMystiaCooker,
			isOrderLinkedFilter,
			isOrderLinkedNavigationSuspended,
			vibrate,
		]
	);

	const handleFoodTagPress = useCallback(
		(tag: TFoodTagId) => {
			vibrate();
			const isUnselect =
				specialGuestStore.shared.guest.order.foodTag.get() === tag;
			trackEvent(
				isUnselect
					? trackEvent.category.unselect
					: trackEvent.category.select,
				isUnselect
					? 'catalog.customerTag.unselect'
					: 'catalog.customerTag.select',
				`food:${tag}`
			);
			specialGuestStore.onGuestOrderFoodTag(tag);
			if (isOrderLinkedFilter) {
				specialGuestStore.onGuestFilterFoodTag(
					tag,
					hasMystiaCooker,
					!isOrderLinkedNavigationSuspended
				);
			}
		},
		[
			hasMystiaCooker,
			isOrderLinkedFilter,
			isOrderLinkedNavigationSuspended,
			vibrate,
		]
	);

	const handleRefreshGuest = useCallback(() => {
		vibrate();
		const currentGuest = specialGuestStore.shared.guest.id.get();
		if (currentGuest !== null) {
			trackEvent(
				trackEvent.category.unselect,
				'catalog.customer.unselect',
				createGuestTrackLabel('special', currentGuest)
			);
		}
		specialGuestStore.onGuestSelectedChange(null);
		pushState('/special-guests');
	}, [pushState, vibrate]);

	const handleRefreshSelectedItems = useCallback(
		(guestId: TSpecialGuestId) => {
			vibrate();
			trackEvent(
				trackEvent.category.click,
				'catalog.guest.reset',
				createGuestTrackLabel('special', guestId)
			);
			specialGuestStore.refreshGuestSelectedItems();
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

	const avatarRatingContent = hasRating
		? getEvaluationLabelByKey(currentRating)
		: formatSelectionTip(unsatisfiedSelectionTip.rating, t);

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
					'ring-8': currentRating === 'exgood',
				},
				avatarRatingColor !== undefined &&
					ratingStyles[avatarRatingColor]
			),
		}),
		[avatarRatingColor, currentRating, hasRating, isHighAppearance]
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
			tag: string,
			isPopularTrend: boolean
		) =>
			buildRareTagTooltip(
				{
					currentOrderTag:
						type === 'beverageTag'
							? currentGuestOrder.beverageTag === null
								? null
								: getBeverageTagLabel(
										currentGuestOrder.beverageTag
									)
							: currentGuestOrder.foodTag === null
								? null
								: getFoodTagLabel(currentGuestOrder.foodTag),
					hasMystiaCooker,
					isDarkMatter: Boolean(isDarkMatter),
					isOrderLinkedFilter,
					isPopularTrend,
					tag,
					type,
				},
				t
			),
		[
			currentGuestOrder,
			hasMystiaCooker,
			isDarkMatter,
			isOrderLinkedFilter,
			t,
		]
	);

	if (currentSpecialGuest === null) {
		return null;
	}

	const {
		beverageTagMapping: currentGuestBeverageTagMapping,
		beverageTags: currentGuestBeverageTags,
		dlc: currentGuestDlc,
		enduranceLimit: currentGuestEnduranceLimit,
		name: currentGuestName,
		negativeTags: currentGuestNegativeTags,
		positiveTagMapping: currentGuestPositiveTagMapping,
		positiveTags: currentGuestPositiveTags,
		price: currentGuestPrice,
	} = specialGuestCatalog.getDisplayPropsById(currentSpecialGuest);
	const currentGuestRecord = specialGuestCatalog.data.find(
		({ id }) => id === currentSpecialGuest
	);
	const currentGuestCollaboration =
		currentGuestRecord !== undefined &&
		'collaboration' in currentGuestRecord
			? currentGuestRecord.collaboration
			: undefined;
	const {
		averagePrice: currentGuestAveragePrice,
		enduranceLimitPercent: currentGuestEnduranceLimitPercent,
		hasEnduranceLimit,
		hasNegativeSpellCards,
		hasOtherPlaces,
		mainPlace: currentGuestMainPlace,
		placeContent,
	} = getSpecialGuestDisplayMeta(
		specialGuestCatalog,
		currentSpecialGuest,
		locale
	);

	const dlcLabel = getDlcLabel(currentGuestDlc);
	const dlcShortLabel =
		currentGuestDlc === 0 ? '' : DLC_LABEL_MAP[currentGuestDlc].shortLabel;
	const sourceLabel =
		currentGuestCollaboration === undefined
			? dlcLabel
			: getCollaborationLabel(currentGuestCollaboration);
	const sourceShortLabel =
		currentGuestCollaboration === undefined
			? dlcShortLabel
			: t('guests.guestCard.collaboration');

	const enduranceLimitContent = (
		<div>
			<p>
				{hasEnduranceLimit ? (
					<>
						{t('guests.guestCard.budgetOverrun')}
						<Price showSymbol={false}>
							{currentGuestEnduranceLimitPercent}
						</Price>
						%
					</>
				) : hasNegativeSpellCards ? (
					t('guests.guestCard.noBudgetOverrun')
				) : (
					''
				)}
				{hasNegativeSpellCards &&
					t(
						hasEnduranceLimit
							? 'guests.guestCard.penaltyExceeded'
							: 'guests.guestCard.penaltyOverspent'
					)}
			</p>
			<p>
				{t('guests.guestCard.budgetMin')}
				<Price>
					{Math.ceil(
						currentGuestPrice[0] * currentGuestEnduranceLimit
					)}
				</Price>
				{t('guests.guestCard.budgetAverage')}
				<Price>
					{currentGuestAveragePrice}
					{hasEnduranceLimit &&
						`-${Math.ceil(currentGuestAveragePrice * currentGuestEnduranceLimit)}`}
				</Price>
				{t('guests.guestCard.budgetMax')}
				<Price>
					{Math.ceil(
						currentGuestPrice[1] * currentGuestEnduranceLimit
					)}
				</Price>
			</p>
		</div>
	);

	return (
		<Card fullWidth shadow="sm" classNames={cardClassNames}>
			<div className="relative flex flex-col gap-3 p-4 md:flex-row">
				<div className="flex flex-col justify-evenly gap-2">
					<div
						data-tutorial-guest-rating
						className="relative self-center"
					>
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
													<SlidingSprite
														target="special_guest"
														recordId={
															currentSpecialGuest
														}
														size={4}
													/>
												}
												classNames={avatarClassNames}
											/>
											<span className="whitespace-nowrap text-center font-bold">
												{currentGuestName}
											</span>
										</div>
									</PopoverTrigger>
								</div>
							}
						/>
					</div>
					<div className="whitespace-nowrap text-tiny font-medium text-default-800">
						<p className="flex justify-between gap-10">
							{sourceShortLabel ? (
								<Popover showArrow offset={4}>
									<Tooltip
										showArrow
										content={sourceLabel}
										offset={0}
									>
										<span>
											<PopoverTrigger>
												<span
													role="button"
													tabIndex={0}
													title={sourceLabel}
													className={cn(
														'opacity-100',
														CLASSNAME_FOCUS_VISIBLE_OUTLINE,
														'underline-dotted-linear'
													)}
												>
													{sourceShortLabel}
												</span>
											</PopoverTrigger>
										</span>
									</Tooltip>
									<PopoverContent>
										{sourceLabel}
									</PopoverContent>
								</Popover>
							) : (
								<span>{sourceLabel}</span>
							)}
							<Popover showArrow offset={hasOtherPlaces ? 6 : 4}>
								<Tooltip
									showArrow
									content={placeContent}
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
															hasOtherPlaces,
													}
												)}
											>
												{currentGuestMainPlace}
											</span>
										</PopoverTrigger>
									</span>
								</Tooltip>
								<PopoverContent>{placeContent}</PopoverContent>
							</Popover>
						</p>
						<div className="flex items-center justify-between gap-4">
							<p>
								{t('guests.guestCard.mayHold')}
								<Popover showArrow offset={4}>
									<Tooltip
										showArrow
										content={enduranceLimitContent}
										offset={0}
									>
										<span className="cursor-pointer">
											<PopoverTrigger>
												<span
													role="button"
													tabIndex={0}
													className={cn(
														CLASSNAME_FOCUS_VISIBLE_OUTLINE,
														'underline-dotted-linear'
													)}
												>
													<Price>
														{currentGuestPrice}
													</Price>
												</span>
											</PopoverTrigger>
										</span>
									</Tooltip>
									<PopoverContent>
										{enduranceLimitContent}
									</PopoverContent>
								</Popover>
							</p>
							<InfoButton
								cardInfoActionContainer={infoActionContainer}
							/>
						</div>
					</div>
				</div>
				<Divider className="md:hidden" />
				<Divider orientation="vertical" className="hidden md:block" />
				<div className="flex w-full flex-col justify-evenly gap-3 whitespace-nowrap">
					{!checkLengthEmpty(currentGuestPositiveTags) && (
						<TagGroup>
							{currentGuestPositiveTags
								.toSorted(compareFoodTagLabels)
								.map((tag) => {
									const tagLabel = getFoodTagLabel(tag);
									const isPopularTrend =
										isPopularTrendTag(tag);
									const tagDescription = (
										currentGuestPositiveTagMapping as Partial<
											Record<TFoodTagId, string>
										>
									)[tag];
									return (
										<Tooltip
											key={tag}
											showArrow
											content={getTagTooltip(
												'foodTag',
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
												tag={
													isShowTagDescription &&
													tagDescription !== undefined
														? [
																tagLabel,
																tagDescription,
															]
														: tagLabel
												}
												tagStyle={
													SPECIAL_GUEST_TAG_STYLE.positive
												}
												tagType="positive"
												data-tutorial-food-tag={tag}
												onPress={
													isPopularTrend
														? undefined
														: () => {
																handleFoodTagPress(
																	tag
																);
															}
												}
												aria-label={`${tagLabel}${
													isPopularTrend
														? t(
																'guests.tagStatus.notOrdered'
															)
														: currentGuestOrder.foodTag ===
															  tag
															? t(
																	'guests.tagStatus.selected'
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
															isPopularTrend ||
															(hasMystiaCooker &&
																!isDarkMatter &&
																!isOrderLinkedFilter),
														'data-[hover=true]:opacity-hover data-[pressed=true]:opacity-hover':
															!isPopularTrend,
														'font-normal opacity-50':
															// eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
															isDarkMatter ||
															!currentFoodTagsWithTrend.includes(
																tag
															),
														'ring-2 ring-current':
															!isPopularTrend &&
															currentGuestOrder.foodTag ===
																tag &&
															((hasMystiaCooker &&
																// eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
																isDarkMatter) ||
																!hasMystiaCooker),
													}
												)}
											/>
										</Tooltip>
									);
								})}
						</TagGroup>
					)}
					{!checkLengthEmpty(currentGuestNegativeTags) && (
						<TagGroup>
							{currentGuestNegativeTags
								.toSorted(compareFoodTagLabels)
								.map((tag) => (
									<Tags.Tag
										key={tag}
										tag={getFoodTagLabel(tag)}
										tagStyle={
											SPECIAL_GUEST_TAG_STYLE.negative
										}
										tagType="negative"
										className={cn(
											'cursor-not-allowed p-1 font-semibold leading-none',
											{
												'font-normal opacity-50':
													// eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
													isDarkMatter ||
													!currentFoodTagsWithTrend.includes(
														tag
													),
											}
										)}
									/>
								))}
						</TagGroup>
					)}
					{!checkLengthEmpty(currentGuestBeverageTags) && (
						<TagGroup>
							{currentGuestBeverageTags
								.toSorted(numberSort)
								.map((tag) => {
									const tagLabel = getBeverageTagLabel(tag);
									const tagDescription = (
										currentGuestBeverageTagMapping as Partial<
											Record<TBeverageTagId, string>
										>
									)[tag];
									return (
										<Tooltip
											key={tag}
											showArrow
											content={getTagTooltip(
												'beverageTag',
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
												tag={
													isShowTagDescription &&
													tagDescription !== undefined
														? [
																tagLabel,
																tagDescription,
															]
														: tagLabel
												}
												tagStyle={
													SPECIAL_GUEST_TAG_STYLE.beverage
												}
												tagType="positive"
												data-tutorial-beverage-tag={tag}
												onPress={() => {
													handleBeverageTagPress(tag);
												}}
												aria-label={`${tagLabel}${
													currentGuestOrder.beverageTag ===
													tag
														? t(
																'guests.tagStatus.selected'
															)
														: ''
												}${
													beverageTags.includes(tag)
														? t(
																'guests.tagStatus.satisfied'
															)
														: ''
												}`}
												className={cn(
													'p-1 font-semibold leading-none data-[hover=true]:opacity-hover data-[pressed=true]:opacity-hover',
													{
														'cursor-not-allowed':
															hasMystiaCooker &&
															!isDarkMatter &&
															!isOrderLinkedFilter,
														'font-normal opacity-50':
															!beverageTags.includes(
																tag
															),
														'ring-2 ring-current':
															currentGuestOrder.beverageTag ===
																tag &&
															((hasMystiaCooker &&
																// eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
																isDarkMatter) ||
																!hasMystiaCooker),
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
								handleRefreshSelectedItems(currentSpecialGuest);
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
			<div ref={setInfoActionContainer} />
		</Card>
	);
}

export default memo(GuestCard);
