import { faCircleQuestion } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Divider } from '@heroui/divider';
import { Select, SelectItem } from '@heroui/select';
import { cn } from '@heroui/theme';
import { AnimatePresence, motion } from 'framer-motion';
import {
	Fragment,
	memo,
	useEffect,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
} from 'react';

import Avatar from '@/design/ui/components/avatar';
import Button from '@/design/ui/components/button';
import Card from '@/design/ui/components/card';
import FadeMotionDiv, {
	type IFadeMotionDivProps,
} from '@/design/ui/components/fadeMotionDiv';
import Ol from '@/design/ui/components/ol';
import Placeholder from '@/design/ui/components/placeholder';
import Popover, {
	PopoverContent,
	PopoverTrigger,
} from '@/design/ui/components/popover';
import { useBreakpoint } from '@/design/ui/hooks/useBreakpoint';
import { useMotionProps } from '@/design/ui/hooks/useMotionProps';
import { useReducedMotion } from '@/design/ui/hooks/useReducedMotion';
import { MOTION_DURATION_S, MOTION_EASE } from '@/design/ui/motion';

import { GUEST_RATING_KEY } from '@/domain/evaluation/labels';
import { getEvaluationLabelByKey } from '@/domain/evaluation/localizedLabels';
import { getRecommendationSortProfileLabel } from '@/domain/recommendations/localizedLabels';
import { type TRecommendationSortProfile } from '@/domain/recommendations/sortProfiles';

import { trackEvent } from '@/features/analytics/client/trackEvent';
import { createGuestMealTrackLabel } from '@/features/catalog/guests/shared/client/analytics/guestTrackLabel';
import RatingAvatarShell from '@/features/catalog/guests/shared/client/components/ratingAvatarShell';
import { Plus } from '@/features/catalog/guests/shared/client/components/resultCardAtoms';
import TagGroup from '@/features/catalog/guests/shared/client/components/tagGroup';
import SavedMealRatingContent from '@/features/catalog/guests/shared/client/mealPlanning/savedMealRatingContent';
import { catalogGuestsMessages } from '@/features/catalog/guests/shared/messages';
import { specialGuestStore } from '@/features/catalog/guests/special/client/state/store';
import { useSuggestedMealsViewModel } from '@/features/catalog/guests/special/client/useSuggestedMealsViewModel';
import { useSupportRecommendationTracking } from '@/features/catalog/guests/special/client/useSupportRecommendationTracking';
import {
	BEVERAGE_TAG_STYLE,
	FOOD_TAG_STYLE,
} from '@/features/catalog/presentation/tagStyles';
import Price from '@/features/catalog/shared/client/components/Price';
import Sprite from '@/features/catalog/shared/client/components/Sprite';
import Tags from '@/features/catalog/shared/client/components/Tags';
import { useCatalogLocalizationRevision } from '@/features/catalog/shared/client/localization/catalogLocalizationRevision';
import {
	getBeverageTagLabel,
	getFoodTagLabel,
} from '@/features/catalog/shared/client/localization/tagLabels';
import { useViewInNewWindow } from '@/features/itemSharing/client/hooks/useViewInNewWindow';
import {
	LoginGateSurface,
	useLoginGateAccess,
} from '@/features/loginGate/client/access/useLoginGateAccess';
import LoginGateList from '@/features/loginGate/client/components/LoginGateList';
import LoginGatePrompt from '@/features/loginGate/client/components/LoginGatePrompt';
import LoginGateTooltip from '@/features/loginGate/client/components/LoginGateTooltip';
import {
	checkElementVisible,
	useElementVisibility,
} from '@/features/loginGate/client/hooks/useElementVisibility';
import { useVibrate } from '@/features/preferences/client/useVibrate';
import { markSuggestedMealUserRequest } from '@/features/recommendations/client/state/suggestedMealsUiStore';

import { useI18n } from '@/shared/i18n/useI18n';
import { useDocumentVisibility } from '@/shared/react/useDocumentVisibility';
import { checkLengthEmpty } from '@/shared/utilities/collections/check';

import {
	SUGGESTED_MEAL_ALTERNATIVE_STATUS_LABEL_KEYS,
	SUGGESTED_MEAL_STATUS_MESSAGE_KEYS,
} from './suggestedMealCopy';

const REFRESHING_NOTICE_DELAY_MS = 160;
const SUGGESTED_MEAL_LAYOUT_BREAKPOINT = { desktop: 768, mobile: 0 } as const;
const STATUS_NOTICE_ANIMATE = { height: 'auto', opacity: 1 } as const;
const STATUS_NOTICE_HIDDEN = { height: 0, opacity: 0 } as const;
const RATING_AVATAR_CLASS_NAMES = {
	base: 'h-auto min-h-5 w-44 py-0.5 ring-offset-0',
	fallback: 'static w-full translate-x-0 translate-y-0',
} as const;

function useDeferredRefreshingNotice(isRefreshing: boolean) {
	const [isVisible, setIsVisible] = useState(false);

	useEffect(() => {
		if (!isRefreshing) {
			setIsVisible(false);
			return;
		}

		const timeoutId = setTimeout(() => {
			setIsVisible(true);
		}, REFRESHING_NOTICE_DELAY_MS);

		return () => {
			clearTimeout(timeoutId);
		};
	}, [isRefreshing]);

	return isVisible;
}

function SuggestedMealCard() {
	const catalogLocalizationRevision = useCatalogLocalizationRevision();
	const { t } = useI18n(catalogGuestsMessages);
	const selectMotionProps = useMotionProps('select');
	const isReducedMotion = useReducedMotion();
	const { breakpoint: placement } = useBreakpoint(
		{ left: 1280, top: -1 },
		'top'
	);
	const { breakpoint: suggestedMealLayout } = useBreakpoint(
		SUGGESTED_MEAL_LAYOUT_BREAKPOINT,
		'mobile'
	);
	const {
		availableFoodCookers,
		currentBeverage,
		currentFood,
		currentGuestName,
		currentGuestOrder,
		currentSpecialGuest,
		effectiveSortProfileLabel,
		handleCookerChange,
		handleMaxExtraChange,
		handleMaxRatingChange,
		handleMaxResultsChange,
		handleSortProfileChange,
		hasMystiaCooker,
		isHighAppearance,
		isVisible,
		selectableMaxExtraIngredients,
		selectableMaxRatings,
		selectableMaxResults,
		selectedCookerKeys,
		selectedMaxExtraKeys,
		selectedMaxRatingKeys,
		selectedMaxResultKeys,
		selectedSortProfileKeys,
		sortProfileOptions,
		suggestMaxRating,
		suggestedMealRows,
		suggestionGeneration,
		suggestionRequestKey,
		suggestionRequestSource,
		suggestionStatus,
	} = useSuggestedMealsViewModel();
	const loginGateAccess = useLoginGateAccess(
		'recommendation.suggestedMeals',
		{ initialMode: 'pending' }
	);
	const {
		bypass: bypassLoginGate,
		prepare: prepareLoginGate,
		request: requestLoginGate,
	} = loginGateAccess;
	const isDocumentVisible = useDocumentVisibility();
	const isRefreshingNoticeVisible = useDeferredRefreshingNotice(
		suggestionStatus === 'refreshing'
	);
	const openWindow = useViewInNewWindow();
	const vibrate = useVibrate();

	const cardRef = useRef<HTMLDivElement | null>(null);
	const hasSuggestedMealRows =
		suggestedMealRows !== null && !checkLengthEmpty(suggestedMealRows);
	const blurredPreviewCount = suggestedMealLayout === 'mobile' ? 2 : 3;
	const handledGateRequestRef = useRef<string | null>(null);
	const preparedGateRequestRef = useRef<string | null>(null);
	const [setCardRef, isCardVisible] = useElementVisibility(
		cardRef,
		hasSuggestedMealRows
	);

	useLayoutEffect(() => {
		if (suggestionStatus !== 'success') {
			if (!hasSuggestedMealRows) {
				handledGateRequestRef.current = null;
				preparedGateRequestRef.current = null;
				bypassLoginGate();
			}
			return;
		}
		if (!hasSuggestedMealRows) {
			handledGateRequestRef.current = null;
			preparedGateRequestRef.current = null;
			bypassLoginGate();
			return;
		}
		const continuationKey = `${suggestionGeneration}:${suggestionRequestKey}`;
		if (
			suggestedMealRows.length > 1 &&
			!isCardVisible &&
			handledGateRequestRef.current !== continuationKey &&
			preparedGateRequestRef.current !== continuationKey
		) {
			preparedGateRequestRef.current = continuationKey;
			prepareLoginGate();
			return;
		}
		if (
			document.visibilityState !== 'visible' ||
			!isDocumentVisible ||
			cardRef.current === null ||
			!checkElementVisible(cardRef.current)
		) {
			return;
		}
		if (handledGateRequestRef.current === continuationKey) {
			return;
		}
		handledGateRequestRef.current = continuationKey;
		preparedGateRequestRef.current = null;
		requestLoginGate({
			continuationKey,
			shouldCount: suggestionRequestSource === 'user',
		});
	}, [
		bypassLoginGate,
		hasSuggestedMealRows,
		isCardVisible,
		isDocumentVisible,
		prepareLoginGate,
		requestLoginGate,
		suggestedMealRows,
		suggestionGeneration,
		suggestionRequestSource,
		suggestionRequestKey,
		suggestionStatus,
	]);

	useSupportRecommendationTracking({
		cardRef,
		currentGuestOrder,
		currentSpecialGuest,
		hasMystiaCooker,
		hasRows: hasSuggestedMealRows,
		isVisible,
		suggestionStatus,
	});

	const selectPopoverProps = useMemo(
		() => ({ motionProps: selectMotionProps, shouldCloseOnScroll: false }),
		[selectMotionProps]
	);

	const selectClassNames = useMemo(
		() => ({
			listboxWrapper:
				'[&_li]:transition-background focus:[&_li]:!bg-default/40 data-[focus=true]:[&_li]:!bg-default/40 data-[hover=true]:[&_li]:!bg-default/40 motion-reduce:[&_li]:transition-none',
			popoverContent: cn({
				'bg-content1/70 backdrop-blur-lg': isHighAppearance,
			}),
			trigger: cn(
				'h-6 min-h-6 bg-default/40 transition-opacity data-[hover=true]:bg-default/40 data-[hover=true]:opacity-hover data-[pressed=true]:opacity-hover motion-reduce:transition-none',
				{ 'backdrop-blur': isHighAppearance }
			),
			value: '!text-default-700',
		}),
		[isHighAppearance]
	);

	const cookerSelectClassNames = useMemo(
		() => ({ base: 'min-w-[116px]', ...selectClassNames }),
		[selectClassNames]
	);

	const maxRatingSelectClassNames = useMemo(
		() => ({ base: 'min-w-28', ...selectClassNames }),
		[selectClassNames]
	);

	const maxExtraSelectClassNames = useMemo(
		() => ({ base: 'min-w-20', ...selectClassNames }),
		[selectClassNames]
	);

	const sortProfileSelectClassNames = useMemo(
		() => ({ base: 'min-w-28', ...selectClassNames }),
		[selectClassNames]
	);

	const cardClassNames = useMemo(
		() => ({
			base: cn({ 'bg-content1/40 backdrop-blur': isHighAppearance }),
		}),
		[isHighAppearance]
	);

	const statusNoticeTransition = useMemo(
		() => ({
			duration: isReducedMotion ? 0 : MOTION_DURATION_S.fast,
			ease: MOTION_EASE.standard,
		}),
		[isReducedMotion]
	);

	let content: IFadeMotionDivProps['children'];
	let contentTarget: IFadeMotionDivProps['target'];

	if (isVisible && currentGuestName !== null) {
		const maxRatingKey = GUEST_RATING_KEY[suggestMaxRating];
		const maxRatingLabel =
			maxRatingKey === undefined
				? getEvaluationLabelByKey('exgood')
				: getEvaluationLabelByKey(maxRatingKey);
		const isResultInteractionDisabled = suggestionStatus !== 'success';
		const statusNotice = isRefreshingNoticeVisible
			? {
					className: 'text-default-500',
					text: t(SUGGESTED_MEAL_STATUS_MESSAGE_KEYS.refreshing),
				}
			: suggestionStatus === 'error' && hasSuggestedMealRows
				? {
						className: 'text-danger-600',
						text: t(
							SUGGESTED_MEAL_STATUS_MESSAGE_KEYS.refreshFailed
						),
					}
				: null;

		const cookerSelect = (
			<div className="flex items-center justify-between gap-2">
				<span
					className={cn(
						'inline-flex items-center gap-1 whitespace-nowrap text-small font-medium leading-8 text-default-700',
						currentFood !== null && '-mt-2 xl:mt-0'
					)}
				>
					{t('guests.suggestedMeal.title')}
					<Popover showArrow>
						<PopoverTrigger>
							<span
								role="button"
								tabIndex={0}
								aria-label={t(
									'guests.suggestedMeal.explainerAria'
								)}
								className="inline-flex cursor-pointer items-center text-default-500 transition-opacity hover:opacity-hover active:opacity-hover"
							>
								<FontAwesomeIcon
									icon={faCircleQuestion}
									size="sm"
								/>
							</span>
						</PopoverTrigger>
						<PopoverContent>
							<div className="max-w-80 space-y-1.5 p-1 text-tiny text-default-700">
								<p className="font-medium">
									{t('guests.suggestedMeal.whatTitle')}
								</p>
								<Ol className="space-y-0.5">
									<Ol.Li>
										{t('guests.suggestedMeal.what.none')}
									</Ol.Li>
									<Ol.Li>
										{t(
											'guests.suggestedMeal.what.foodOnly'
										)}
									</Ol.Li>
									<Ol.Li>
										{t(
											'guests.suggestedMeal.what.beverageOnly'
										)}
									</Ol.Li>
									<Ol.Li>
										{t('guests.suggestedMeal.what.both')}
									</Ol.Li>
								</Ol>
								<p className="font-medium">
									{t('guests.suggestedMeal.currentProfile', {
										profile: effectiveSortProfileLabel,
									})}
								</p>
								<Ol className="space-y-0.5">
									<Ol.Li>
										{t(
											'guests.suggestedMeal.profile.material'
										)}
									</Ol.Li>
									<Ol.Li>
										{t(
											'guests.suggestedMeal.profile.availability'
										)}
									</Ol.Li>
									<Ol.Li>
										{t(
											'guests.suggestedMeal.profile.lowPrice'
										)}
									</Ol.Li>
									<Ol.Li>
										{t(
											'guests.suggestedMeal.profile.highPrice'
										)}
									</Ol.Li>
								</Ol>
								<p className="font-medium">
									{t('guests.suggestedMeal.filterTitle')}
								</p>
								<Ol className="space-y-0.5">
									<Ol.Li>
										{t('guests.suggestedMeal.filter.p1', {
											rating: maxRatingLabel,
										})}
									</Ol.Li>
									<Ol.Li>
										{t('guests.suggestedMeal.filter.p2')}
									</Ol.Li>
									<Ol.Li>
										{t('guests.suggestedMeal.filter.p3')}
									</Ol.Li>
								</Ol>
								<p className="font-medium">
									{t('guests.suggestedMeal.resultTitle')}
								</p>
								<Ol className="space-y-0.5">
									<Ol.Li>
										{t('guests.suggestedMeal.result.p1')}
									</Ol.Li>
									<Ol.Li>
										{t('guests.suggestedMeal.result.p2')}
									</Ol.Li>
								</Ol>
								<p className="font-medium text-danger-700">
									{t('guests.suggestedMeal.tabNote')}
								</p>
							</div>
						</PopoverContent>
					</Popover>
				</span>
				<Popover
					shouldBlockScroll
					placement="bottom-end"
					shouldCloseOnScroll={false}
				>
					<PopoverTrigger>
						<Button
							size="sm"
							variant="flat"
							aria-label={t('guests.suggestedMeal.settingsAria')}
							className="h-6 min-h-6"
							title={t('guests.suggestedMeal.settingsAria')}
						>
							{t('guests.suggestedMeal.settingsTitle')}
						</Button>
					</PopoverTrigger>
					<PopoverContent className="max-h-[calc(100dvh-2rem)] w-72 max-w-[calc(100vw-2rem)] overflow-y-auto px-3.5 py-2">
						<div className="w-full space-y-3 text-default-700">
							<p className="text-tiny">
								{t('guests.suggestedMeal.settingsNote')}
							</p>
							{currentFood === null && (
								<label className="block space-y-1">
									<span className="block cursor-auto px-1 text-tiny font-medium">
										{t('guests.table.column.cookerType')}
									</span>
									<Select
										disableAnimation={isReducedMotion}
										isVirtualized={false}
										items={availableFoodCookers}
										placeholder={t(
											'guests.suggestedMeal.allPlaceholder'
										)}
										selectedKeys={selectedCookerKeys}
										size="sm"
										variant="flat"
										onSelectionChange={handleCookerChange}
										aria-label={t(
											'guests.suggestedMeal.cookerAria'
										)}
										title={t(
											'guests.suggestedMeal.cookerAria'
										)}
										popoverProps={selectPopoverProps}
										classNames={cookerSelectClassNames}
									>
										{({ id, name }) => (
											<SelectItem
												key={id.toString()}
												textValue={name}
											>
												<div className="flex items-center">
													<Sprite
														target="cooker"
														recordId={id}
														size={1}
													/>
													<span className="ml-1">
														{name}
													</span>
												</div>
											</SelectItem>
										)}
									</Select>
								</label>
							)}
							<label className="block space-y-1">
								<span className="block cursor-auto px-1 text-tiny font-medium">
									{t('guests.suggestedMeal.strategyLabel')}
								</span>
								<Select
									key={catalogLocalizationRevision}
									disallowEmptySelection
									disableAnimation={isReducedMotion}
									isVirtualized={false}
									items={sortProfileOptions}
									selectedKeys={selectedSortProfileKeys}
									selectionMode="single"
									size="sm"
									variant="flat"
									onSelectionChange={handleSortProfileChange}
									aria-label={t(
										'guests.suggestedMeal.strategyAria'
									)}
									title={t(
										'guests.suggestedMeal.strategyAria'
									)}
									popoverProps={selectPopoverProps}
									classNames={sortProfileSelectClassNames}
								>
									{({ labelKey, value }) => {
										const label =
											labelKey === null
												? getRecommendationSortProfileLabel(
														value as TRecommendationSortProfile
													)
												: t(labelKey);
										return (
											<SelectItem
												key={value}
												textValue={label}
											>
												{label}
											</SelectItem>
										);
									}}
								</Select>
							</label>
							<label className="block space-y-1">
								<span className="block cursor-auto px-1 text-tiny font-medium">
									{t('guests.suggestedMeal.countLabel')}
								</span>
								<Select
									disallowEmptySelection
									disableAnimation={isReducedMotion}
									isVirtualized={false}
									items={selectableMaxResults}
									selectedKeys={selectedMaxResultKeys}
									size="sm"
									variant="flat"
									onSelectionChange={handleMaxResultsChange}
									aria-label={t(
										'guests.suggestedMeal.countAria'
									)}
									title={t('guests.suggestedMeal.countAria')}
									popoverProps={selectPopoverProps}
									classNames={maxExtraSelectClassNames}
								>
									{({ value }) => (
										<SelectItem
											key={value.toString()}
											textValue={value.toString()}
										>
											{value}
										</SelectItem>
									)}
								</Select>
							</label>
							<label className="block space-y-1">
								<span className="block cursor-auto px-1 text-tiny font-medium">
									{t('guests.suggestedMeal.maxRatingLabel')}
								</span>
								<Select
									key={catalogLocalizationRevision}
									disallowEmptySelection
									disableAnimation={isReducedMotion}
									isVirtualized={false}
									items={selectableMaxRatings}
									selectedKeys={selectedMaxRatingKeys}
									size="sm"
									variant="flat"
									onSelectionChange={handleMaxRatingChange}
									aria-label={t(
										'guests.suggestedMeal.maxRatingAria'
									)}
									title={t(
										'guests.suggestedMeal.maxRatingAria'
									)}
									popoverProps={selectPopoverProps}
									classNames={maxRatingSelectClassNames}
								>
									{({ label, value }) => {
										const ratingKey =
											GUEST_RATING_KEY[value];
										const itemLabel =
											ratingKey === undefined
												? label
												: getEvaluationLabelByKey(
														ratingKey
													);
										return (
											<SelectItem
												key={value.toString()}
												textValue={itemLabel}
											>
												{itemLabel}
											</SelectItem>
										);
									}}
								</Select>
							</label>
							<label className="block space-y-1">
								<span className="block cursor-auto px-1 text-tiny font-medium">
									{t('guests.suggestedMeal.maxExtraLabel')}
								</span>
								<Select
									key={catalogLocalizationRevision}
									disableAnimation={isReducedMotion}
									isVirtualized={false}
									items={selectableMaxExtraIngredients}
									placeholder={t(
										'guests.suggestedMeal.unlimitedPlaceholder'
									)}
									selectedKeys={selectedMaxExtraKeys}
									size="sm"
									variant="flat"
									onSelectionChange={handleMaxExtraChange}
									aria-label={t(
										'guests.suggestedMeal.maxExtraAria'
									)}
									title={t(
										'guests.suggestedMeal.maxExtraAria'
									)}
									popoverProps={selectPopoverProps}
									classNames={maxExtraSelectClassNames}
								>
									{({ label, value }) => {
										const itemLabel =
											value === null
												? t(
														'guests.suggestedMeal.unlimitedPlaceholder'
													)
												: label;
										return (
											<SelectItem
												key={
													value === null
														? ''
														: value.toString()
												}
												textValue={itemLabel}
											>
												{itemLabel}
											</SelectItem>
										);
									}}
								</Select>
							</label>
						</div>
					</PopoverContent>
				</Popover>
			</div>
		);

		content = (
			<Card
				ref={setCardRef}
				fullWidth
				shadow="sm"
				classNames={cardClassNames}
			>
				<div
					data-tutorial-suggested-meals
					className="space-y-3 p-4 xl:p-2 xl:pb-4"
				>
					{cookerSelect}
					<AnimatePresence initial={false}>
						{statusNotice !== null && (
							<motion.div
								key="suggestion-status-notice"
								animate={STATUS_NOTICE_ANIMATE}
								exit={STATUS_NOTICE_HIDDEN}
								initial={STATUS_NOTICE_HIDDEN}
								transition={statusNoticeTransition}
								className="!mt-0 overflow-hidden"
							>
								<p
									className={cn(
										'pt-3 text-tiny',
										statusNotice.className
									)}
									aria-live="polite"
								>
									{statusNotice.text}
								</p>
							</motion.div>
						)}
					</AnimatePresence>
					<Divider className="md:hidden" />
					{suggestionStatus === 'pending' ? (
						<Placeholder className="py-4">
							{t(SUGGESTED_MEAL_STATUS_MESSAGE_KEYS.loading)}
						</Placeholder>
					) : hasSuggestedMealRows ? (
						<LoginGateList
							countKind="recommendations"
							items={suggestedMealRows}
							maxBlurredItems={blurredPreviewCount}
							maxHeight="none"
							overlay={
								<LoginGatePrompt
									count={{
										kind: 'recommendations',
										value: suggestedMealRows.length - 1,
									}}
									moduleKey="recommendation.suggestedMeals"
									variant="card"
								/>
							}
							blurContentClassName="space-y-3"
							renderItem={(
								{
									alternativesStatus,
									beverage,
									beverageAlternatives,
									beverageAlternativesStatus,
									cooker,
									ensureAlternatives,
									ensureBeverageAlternatives,
									extraIngredients,
									food,
									getAlternatives,
									hasAlternativesLoaded,
									hasMystiaCooker: rowHasMystiaCooker,
									ingredients,
									isDarkMatter,
									key,
									matchedBeverageTags,
									matchedFoodTags,
									meal,
									order,
									price,
									ratingKey,
									visibleExtraIngredients,
								},
								_loopIndex,
								{ isLast }
							) => {
								const rating =
									getEvaluationLabelByKey(ratingKey);
								const beverageDetailsLabel = t(
									'guests.table.viewBeverageTip',
									{ name: beverage.name }
								);
								const beverageAlternativesLabel = t(
									'guests.suggestedMeal.beverageAlternativesLabel',
									{ name: beverage.name }
								);
								const cookerLabel = t(
									'guests.savedMeal.viewCookerTip',
									{ name: cooker.name }
								);
								const foodLabel = t(
									'guests.table.viewFoodTip',
									{ name: food.displayName }
								);
								return (
									<Fragment key={key}>
										<div className="relative flex flex-col items-center gap-4 md:static md:flex-row md:gap-3 lg:gap-4 xl:gap-3">
											<div className="flex flex-1 flex-col flex-wrap items-center gap-3 md:flex-row md:flex-nowrap md:gap-2 lg:gap-3 xl:gap-2">
												<RatingAvatarShell
													color={ratingKey}
													containerPadding={24}
													contentClassName="max-w-[calc(100vw-3rem)]"
													content={
														<SavedMealRatingContent
															hasMystiaCooker={
																rowHasMystiaCooker
															}
															isDarkMatter={
																isDarkMatter
															}
															matchedBeverageTags={
																matchedBeverageTags
															}
															matchedFoodTags={
																matchedFoodTags
															}
															order={order}
															rating={rating}
														/>
													}
													placement={placement}
													popoverOffset={12}
													trigger={
														<span className="cursor-pointer">
															<PopoverTrigger>
																<Avatar
																	isBordered
																	showFallback
																	color={
																		ratingKey
																	}
																	fallback={
																		<TagGroup className="min-h-4 items-center justify-center gap-1 whitespace-nowrap">
																			{price !==
																				0 && (
																				<Tags.Tag
																					tag={
																						<Price>
																							{
																								price
																							}
																						</Price>
																					}
																					className="p-0.5"
																				/>
																			)}
																			{order.foodTag !==
																				null &&
																				(isDarkMatter ||
																					!rowHasMystiaCooker) && (
																					<Tags.Tag
																						tag={getFoodTagLabel(
																							order.foodTag
																						)}
																						tagStyle={
																							FOOD_TAG_STYLE.positive
																						}
																						className="p-0.5"
																					/>
																				)}
																			{order.beverageTag !==
																				null &&
																				(isDarkMatter ||
																					!rowHasMystiaCooker) && (
																					<Tags.Tag
																						tag={getBeverageTagLabel(
																							order.beverageTag
																						)}
																						tagStyle={
																							BEVERAGE_TAG_STYLE.positive
																						}
																						className="p-0.5"
																					/>
																				)}
																		</TagGroup>
																	}
																	radius="sm"
																	classNames={
																		RATING_AVATAR_CLASS_NAMES
																	}
																/>
															</PopoverTrigger>
														</span>
													}
												/>
												<div className="flex items-center gap-2 xl:gap-1">
													<LoginGateTooltip
														showArrow
														content={cookerLabel}
														offset={8}
													>
														<Sprite
															target="cooker"
															recordId={cooker.id}
															size={1.5}
															onPress={() => {
																openWindow(
																	'cookers',
																	cooker.id
																);
															}}
															aria-label={
																cookerLabel
															}
															role="button"
														/>
													</LoginGateTooltip>
													<LoginGateTooltip
														showArrow
														content={foodLabel}
														offset={4}
													>
														<Sprite
															target="food"
															recordId={food.id}
															size={2}
															onPress={() => {
																openWindow(
																	'foods',
																	food.id
																);
															}}
															aria-label={
																foodLabel
															}
															role="button"
														/>
													</LoginGateTooltip>
													<Plus
														size={0.75}
														className="mx-2 md:mx-0 lg:mx-2 xl:mx-0"
													/>
													{currentBeverage === null &&
													suggestionStatus ===
														'success' ? (
														<Popover
															showArrow
															offset={6}
															placement="bottom"
															onOpenChange={(
																isOpen
															) => {
																if (isOpen) {
																	ensureBeverageAlternatives();
																}
															}}
														>
															<LoginGateTooltip
																showArrow
																content={
																	beverageAlternativesLabel
																}
																offset={4}
															>
																<span className="flex cursor-pointer">
																	<PopoverTrigger>
																		<Sprite
																			target="beverage"
																			recordId={
																				beverage.id
																			}
																			size={
																				2
																			}
																			aria-label={
																				beverageAlternativesLabel
																			}
																			role="button"
																		/>
																	</PopoverTrigger>
																</span>
															</LoginGateTooltip>
															<PopoverContent>
																<div className="flex max-w-64 flex-col gap-1 p-1">
																	<div className="flex items-center justify-between gap-2">
																		<span
																			role="status"
																			aria-live="polite"
																			className="text-tiny text-default-700"
																		>
																			{beverageAlternativesStatus ===
																				'pending' ||
																			beverageAlternativesStatus ===
																				'idle'
																				? t(
																						SUGGESTED_MEAL_ALTERNATIVE_STATUS_LABEL_KEYS.loading
																					)
																				: beverageAlternativesStatus ===
																					  'error'
																					? t(
																							SUGGESTED_MEAL_ALTERNATIVE_STATUS_LABEL_KEYS.failed
																						)
																					: checkLengthEmpty(
																								beverageAlternatives
																						  )
																						? t(
																								SUGGESTED_MEAL_ALTERNATIVE_STATUS_LABEL_KEYS.empty
																							)
																						: t(
																								SUGGESTED_MEAL_ALTERNATIVE_STATUS_LABEL_KEYS.ready
																							)}
																		</span>
																		<LoginGateTooltip
																			showArrow
																			content={
																				beverageDetailsLabel
																			}
																			size="sm"
																		>
																			<Button
																				size="sm"
																				variant="flat"
																				onPress={() => {
																					openWindow(
																						'beverages',
																						beverage.id
																					);
																				}}
																				aria-label={
																					beverageDetailsLabel
																				}
																				className="h-6 min-h-6 px-2 text-tiny"
																			>
																				{t(
																					'guests.suggestedMeal.originalBeverage'
																				)}
																			</Button>
																		</LoginGateTooltip>
																	</div>
																	{!checkLengthEmpty(
																		beverageAlternatives
																	) && (
																		<div className="flex max-h-48 flex-wrap gap-1 overflow-y-auto">
																			{beverageAlternatives.map(
																				({
																					id: alternativeBeverage,
																					name: alternativeName,
																					price: alternativePrice,
																				}) => {
																					const priceDifference =
																						alternativePrice -
																						price;
																					const alternativeLabel =
																						t(
																							'guests.suggestedMeal.alternativeAria',
																							{
																								alternativePrice,
																								name: alternativeName,
																								price,
																							}
																						);
																					return (
																						<LoginGateTooltip
																							key={
																								alternativeBeverage
																							}
																							showArrow
																							content={
																								<span>
																									{t(
																										'guests.suggestedMeal.alternativeTipPrefix',
																										{
																											name: alternativeName,
																										}
																									)}
																									<Price
																										showSymbol={
																											false
																										}
																									>
																										{
																											price
																										}
																									</Price>
																									{t(
																										'guests.suggestedMeal.alternativeTipMiddle'
																									)}
																									<Price
																										showSymbol={
																											false
																										}
																									>
																										{
																											alternativePrice
																										}
																									</Price>
																								</span>
																							}
																							size="sm"
																						>
																							<span className="flex flex-col items-center gap-0.5 rounded p-0.5">
																								<Sprite
																									target="beverage"
																									recordId={
																										alternativeBeverage
																									}
																									size={
																										2
																									}
																									onPress={() => {
																										openWindow(
																											'beverages',
																											alternativeBeverage
																										);
																									}}
																									aria-label={
																										alternativeLabel
																									}
																									role="button"
																								/>
																								<span
																									className={cn(
																										'text-tiny leading-none',
																										{
																											'text-danger-600':
																												priceDifference >
																												0,
																											'text-default-500':
																												priceDifference ===
																												0,
																											'text-success-600':
																												priceDifference <
																												0,
																										}
																									)}
																								>
																									{priceDifference ===
																									0 ? (
																										t(
																											'guests.suggestedMeal.priceUnchanged'
																										)
																									) : (
																										<>
																											{priceDifference >
																											0
																												? '+'
																												: '-'}
																											{
																												'¥'
																											}
																											<Price
																												showSymbol={
																													false
																												}
																											>
																												{Math.abs(
																													priceDifference
																												)}
																											</Price>
																										</>
																									)}
																								</span>
																							</span>
																						</LoginGateTooltip>
																					);
																				}
																			)}
																		</div>
																	)}
																</div>
															</PopoverContent>
														</Popover>
													) : (
														<LoginGateTooltip
															showArrow
															content={
																beverageDetailsLabel
															}
															offset={4}
														>
															<Sprite
																target="beverage"
																recordId={
																	beverage.id
																}
																size={2}
																onPress={() => {
																	openWindow(
																		'beverages',
																		beverage.id
																	);
																}}
																aria-label={
																	beverageDetailsLabel
																}
																role="button"
															/>
														</LoginGateTooltip>
													)}
												</div>
												<Plus
													size={0.75}
													className="md:mx-0 lg:mx-1 xl:mx-0"
												/>
												<div className="flex items-center gap-x-3 md:gap-x-1 lg:gap-x-3 xl:gap-x-1">
													{ingredients.map(
														(
															{ id, name },
															index
														) => {
															const label = t(
																'guests.savedMeal.viewIngredientTip',
																{ name }
															);
															return (
																<LoginGateTooltip
																	key={`${id}-${index}`}
																	showArrow
																	content={
																		label
																	}
																	offset={4}
																>
																	<Sprite
																		target="ingredient"
																		recordId={
																			id
																		}
																		size={2}
																		onPress={() => {
																			openWindow(
																				'ingredients',
																				id
																			);
																		}}
																		aria-label={
																			label
																		}
																		role="button"
																	/>
																</LoginGateTooltip>
															);
														}
													)}
													{!checkLengthEmpty(
														visibleExtraIngredients
													) && (
														<div className="flex items-center gap-x-3 rounded bg-content2/70 outline outline-2 outline-offset-1 outline-content2 md:gap-x-1 lg:gap-x-3 xl:gap-x-1">
															{visibleExtraIngredients.map(
																(
																	{
																		id,
																		name,
																	},
																	index
																) => {
																	const label =
																		t(
																			'guests.suggestedMeal.extraIngredientLabel',
																			{
																				name,
																			}
																		);
																	const alternatives =
																		getAlternatives(
																			id
																		);
																	return (
																		<Popover
																			key={`${id}-${index}`}
																			showArrow
																			offset={
																				6
																			}
																			placement="bottom"
																			onOpenChange={(
																				isOpen
																			) => {
																				if (
																					isOpen
																				) {
																					ensureAlternatives();
																				}
																			}}
																		>
																			<LoginGateTooltip
																				showArrow
																				content={
																					hasAlternativesLoaded &&
																					checkLengthEmpty(
																						alternatives
																					)
																						? label
																						: t(
																								'guests.suggestedMeal.extraAlternativesLabel',
																								{
																									label,
																								}
																							)
																				}
																				offset={
																					4
																				}
																			>
																				<span className="flex cursor-pointer">
																					<PopoverTrigger>
																						<Sprite
																							target="ingredient"
																							recordId={
																								id
																							}
																							size={
																								2
																							}
																							role="button"
																						/>
																					</PopoverTrigger>
																				</span>
																			</LoginGateTooltip>
																			<PopoverContent>
																				<div className="flex flex-col gap-1 p-1">
																					<span className="text-tiny text-default-700">
																						{alternativesStatus ===
																							'pending' ||
																						alternativesStatus ===
																							'idle'
																							? t(
																									SUGGESTED_MEAL_ALTERNATIVE_STATUS_LABEL_KEYS.loading
																								)
																							: alternativesStatus ===
																								  'error'
																								? t(
																										SUGGESTED_MEAL_ALTERNATIVE_STATUS_LABEL_KEYS.failed
																									)
																								: checkLengthEmpty(
																											alternatives
																									  )
																									? t(
																											SUGGESTED_MEAL_ALTERNATIVE_STATUS_LABEL_KEYS.empty
																										)
																									: t(
																											SUGGESTED_MEAL_ALTERNATIVE_STATUS_LABEL_KEYS.ready
																										)}
																					</span>
																					{!checkLengthEmpty(
																						alternatives
																					) && (
																						<div
																							className={cn(
																								'flex flex-wrap gap-1'
																							)}
																						>
																							{alternatives.map(
																								({
																									id: alternativeIngredient,
																									name: altName,
																								}) => {
																									const altLabel =
																										t(
																											'guests.savedMeal.viewIngredientTip',
																											{
																												name: altName,
																											}
																										);
																									return (
																										<LoginGateTooltip
																											key={
																												alternativeIngredient
																											}
																											showArrow
																											content={
																												altLabel
																											}
																											size="sm"
																										>
																											<Sprite
																												target="ingredient"
																												recordId={
																													alternativeIngredient
																												}
																												size={
																													2
																												}
																												onPress={() => {
																													openWindow(
																														'ingredients',
																														alternativeIngredient
																													);
																												}}
																												aria-label={
																													altLabel
																												}
																												role="button"
																											/>
																										</LoginGateTooltip>
																									);
																								}
																							)}
																						</div>
																					)}
																				</div>
																			</PopoverContent>
																		</Popover>
																	);
																}
															)}
														</div>
													)}
												</div>
											</div>
											<div className="flex w-full flex-row-reverse items-center justify-center gap-2 md:w-auto xl:flex-col">
												<Button
													fullWidth
													isDisabled={
														isResultInteractionDisabled
													}
													color="primary"
													size="sm"
													variant="flat"
													onPress={() => {
														vibrate();
														trackEvent(
															trackEvent.category
																.click,
															'catalog.meal.select',
															currentSpecialGuest ===
																null
																? null
																: createGuestMealTrackLabel(
																		'special',
																		{
																			beverageId:
																				beverage.id,
																			extraIngredientIds:
																				extraIngredients.map(
																					({
																						id,
																					}) =>
																						id
																				),
																			foodId: food.id,
																			guestId:
																				currentSpecialGuest,
																		}
																	)
														);
														markSuggestedMealUserRequest();
														specialGuestStore.applySuggestedMeal(
															currentFood ===
																null ||
																currentBeverage ===
																	null
																? beverage.id
																: null,
															meal
														);
													}}
													className="md:w-auto xl:h-6"
												>
													{t(
														'guests.savedMeal.select'
													)}
												</Button>
											</div>
										</div>
										{!isLast && <Divider />}
									</Fragment>
								);
							}}
						/>
					) : suggestionStatus === 'error' ? (
						<Placeholder className="py-4">
							{t(SUGGESTED_MEAL_STATUS_MESSAGE_KEYS.failed)}
						</Placeholder>
					) : (
						<Placeholder className="py-4">
							{t(SUGGESTED_MEAL_STATUS_MESSAGE_KEYS.noMatch)}
						</Placeholder>
					)}
				</div>
			</Card>
		);
		contentTarget = 'content';
	} else {
		content = null;
		contentTarget = 'null';
	}

	return (
		<LoginGateSurface access={loginGateAccess}>
			<FadeMotionDiv target={contentTarget}>{content}</FadeMotionDiv>
		</LoginGateSurface>
	);
}

export default memo(SuggestedMealCard);
