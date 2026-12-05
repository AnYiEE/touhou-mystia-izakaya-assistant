import { AccordionItem } from '@heroui/accordion';
import { cn } from '@heroui/theme';
import { memo, useCallback, useMemo } from 'react';

import Avatar from '@/design/ui/components/avatar';
import { CLASSNAME_FOCUS_VISIBLE_OUTLINE } from '@/design/ui/components/constant';
import Ol from '@/design/ui/components/ol';
import Popover, {
	PopoverContent,
	PopoverTrigger,
} from '@/design/ui/components/popover';
import PressElement from '@/design/ui/components/pressElement';
import Tooltip from '@/design/ui/components/tooltip';
import { useBreakpoint } from '@/design/ui/hooks/useBreakpoint';

import { LABEL_MAP } from '@/domain/data/guests/special/formatTokens';
import type { TRewardType } from '@/domain/data/shared/types';
import {
	GUEST_EVALUATION_KEY_MAP,
	GUEST_RATING_MAP,
} from '@/domain/evaluation/labels';
import { getEvaluationLabelByText } from '@/domain/evaluation/localizedLabels';
import type { TRatingKey } from '@/domain/evaluation/types';
import { getMapLabel } from '@/domain/places/localizedLabels';

import { trackEvent } from '@/features/analytics/client/trackEvent';
import {
	type TAppShellMessageKey,
	appShellMessages,
} from '@/features/appShell/client/messages';
import InfoButtonBase, {
	InfoSectionTitle,
	type TGuestCardInfoSectionKey,
} from '@/features/catalog/guests/shared/client/components/infoButtonBase';
import { catalogGuestsMessages } from '@/features/catalog/guests/shared/messages';
import { isPopularTrendTag } from '@/features/catalog/guests/shared/presentation/buildTagTooltip';
import { specialGuestStore } from '@/features/catalog/guests/special/client/state/store';
import { getSpecialGuestTachiePath } from '@/features/catalog/presentation/tachiePaths';
import {
	type ITagStyleConfig,
	SPECIAL_GUEST_TAG_STYLE,
} from '@/features/catalog/presentation/tagStyles';
import Price from '@/features/catalog/shared/client/components/Price';
import Sprite from '@/features/catalog/shared/client/components/Sprite';
import Tachie from '@/features/catalog/shared/client/components/Tachie';
import Tags from '@/features/catalog/shared/client/components/Tags';
import {
	getBeverageTagLabel,
	getFoodTagLabel,
} from '@/features/catalog/shared/client/localization/tagLabels';
import { useViewInNewWindow } from '@/features/itemSharing/client/hooks/useViewInNewWindow';
import LoginGateList from '@/features/loginGate/client/components/LoginGateList';
import LoginGateProtectedContent from '@/features/loginGate/client/components/LoginGateProtectedContent';
import SpecialGuestMapLinks from '@/features/maps/client/components/SpecialGuestMapLinks';

import { useI18n } from '@/shared/i18n/useI18n';
import { checkLengthEmpty } from '@/shared/utilities/collections/check';

interface ILevelLabelProps {
	level: number | string;
}

interface IProps {
	cardInfoActionContainer: HTMLElement | null;
}

interface IOrderTextGroupProps<TTagId extends number> {
	getTagLabel: (tagId: TTagId) => string;
	items: ReadonlyArray<{ readonly tagId: TTagId; readonly text: string }>;
	label: string;
	tagStyle: Partial<ITagStyleConfig>;
}

const DEFAULT_EXPANDED_KEYS = ['description'] as const;
const DEFAULT_EXPANDED_KEYS_WITH_BOND = [
	...DEFAULT_EXPANDED_KEYS,
	'bond',
] as const;
const DEFAULT_EXPANDED_KEYS_WITH_CARD = [
	...DEFAULT_EXPANDED_KEYS,
	'card',
] as const;
const DEFAULT_EXPANDED_KEYS_WITH_BOND_AND_CARD = [
	...DEFAULT_EXPANDED_KEYS_WITH_BOND,
	'card',
] as const;
const DESCRIPTION_CLASS_NAMES = {
	content: 'space-y-1 pt-2 text-cjk-flow text-default-900',
} as const;
const BOND_CLASS_NAMES = {
	content: 'flex-col gap-2 pt-2 text-default-900 data-[open=true]:flex',
} as const;
const CHAT_CLASS_NAMES = {
	content: 'pt-2 text-cjk-flow text-small text-default-900',
} as const;
const ORDER_TEXTS_CLASS_NAMES = {
	content: 'space-y-2 pt-2 text-cjk-flow text-default-900',
} as const;
const RATING_CLASS_NAMES = {
	content: 'space-y-1 pt-2 text-cjk-flow text-small text-default-900',
} as const;
const RATING_AVATAR_CLASS_NAMES = { base: 'h-6 w-2 ring-offset-0' } as const;

type TRewardLabelType = Exclude<TRewardType, '采集'>;

const REWARD_TYPE_MESSAGE_KEYS = {
	伙伴: 'appShell.nav.partners',
	厨具: 'appShell.nav.cookers',
	摆件: 'appShell.nav.decorations',
	料理: 'appShell.nav.foods',
	衣服: 'appShell.nav.clothes',
	道具: 'appShell.nav.items',
} as const satisfies Record<TRewardLabelType, TAppShellMessageKey>;

function resolveOrderTexts<TTagId extends number>(
	dedicatedTexts: ReadonlyArray<{
		readonly tagId: TTagId;
		readonly text: string;
	}>,
	getFallbackText: (tagId: TTagId) => string,
	tags: ReadonlyArray<TTagId>
) {
	const dedicatedTextByTagId = new Map(
		dedicatedTexts.map(({ tagId, text }) => [tagId, text])
	);

	return [...new Set(tags)]
		.map((tagId) => {
			const dedicatedText = dedicatedTextByTagId.get(tagId);
			return { tagId, text: dedicatedText ?? getFallbackText(tagId) };
		})
		.sort((left, right) => left.tagId - right.tagId);
}

function OrderTextGroup<TTagId extends number>({
	getTagLabel,
	items,
	label,
	tagStyle,
}: IOrderTextGroupProps<TTagId>) {
	return (
		<section className="space-y-1">
			<p className="font-semibold">{label}</p>
			<div className="space-y-1.5">
				{items.map(({ tagId, text }) => (
					<p key={tagId} className="text-small leading-5">
						<Tags.Tag
							tag={getTagLabel(tagId)}
							tagStyle={tagStyle}
							tagType="positive"
							className="me-2 p-1 text-small font-semibold leading-none"
						/>
						<LoginGateProtectedContent as="span">
							{text}
						</LoginGateProtectedContent>
					</p>
				))}
			</div>
		</section>
	);
}

const LevelLabel = memo<ILevelLabelProps>(function LevelLabel({ level }) {
	const { t } = useI18n(catalogGuestsMessages);

	const levelSeparator = t('guests.info.levelSeparator');
	const shouldPadLevelSeparator = levelSeparator.endsWith(' ');

	return (
		<span
			className={cn('whitespace-nowrap font-medium', {
				'pe-1': shouldPadLevelSeparator,
			})}
		>
			{typeof level === 'number' ? 'Lv.' : ''}
			{level}
			{levelSeparator}
		</span>
	);
});

export default memo<IProps>(function InfoButton({ cardInfoActionContainer }) {
	const { breakpoint: placement } = useBreakpoint(
		{ bottom: -1, 'right-start': 426 },
		'bottom'
	);
	const { t } = useI18n(catalogGuestsMessages);
	const { t: tAppShell } = useI18n(appShellMessages);
	const openWindow = useViewInNewWindow();

	const currentSpecialGuest = specialGuestStore.shared.guest.id.use();
	const bondRewards = specialGuestStore.bondRewards.use();

	const specialGuestCatalog = specialGuestStore.instances.guest.get();

	const supportGuest = useMemo(
		() =>
			currentSpecialGuest === null
				? null
				: { id: currentSpecialGuest, kind: 'special' as const },
		[currentSpecialGuest]
	);

	const handleButtonPress = useCallback(() => {
		if (currentSpecialGuest === null) {
			return;
		}

		trackEvent(
			trackEvent.category.click,
			'catalog.guest.info',
			`specialGuest:${specialGuestCatalog.getDisplayPropsById(currentSpecialGuest, 'name')}`
		);
	}, [currentSpecialGuest, specialGuestCatalog]);

	if (currentSpecialGuest === null || supportGuest === null) {
		return null;
	}

	const currentSpecialGuestData =
		specialGuestCatalog.getDisplayPropsById(currentSpecialGuest);
	const {
		chat: currentSpecialGuestChat,
		description: currentSpecialGuestDescriptionSeed,
		evaluation: currentSpecialGuestEvaluationSeed,
		maps: currentSpecialGuestMaps,
		name: currentSpecialGuestName,
		orderTexts: currentSpecialGuestOrderTexts,
		positiveTags: currentSpecialGuestPositiveTags,
		spellCards: currentSpecialGuestSpellCards,
	} = currentSpecialGuestData;
	const currentSpecialGuestDescription = Array.isArray(
		currentSpecialGuestDescriptionSeed
	)
		? currentSpecialGuestDescriptionSeed
		: [currentSpecialGuestDescriptionSeed, null, null];
	const currentSpecialGuestEvaluation: Record<string, string | null> =
		currentSpecialGuestEvaluationSeed;
	const {
		bondClothes,
		bondCooker,
		bondDecorations,
		bondFoods,
		bondGeneralItems,
		bondPartner,
		collection: currentSpecialGuestCollection,
		hasBondRewards,
	} = bondRewards;

	const currentSpecialGuestMainPlace = getMapLabel(
		currentSpecialGuestMaps[0]
	);
	const hasSpellCards = !checkLengthEmpty(
		Object.keys(currentSpecialGuestSpellCards)
	);
	const hasNegativeSpellCards =
		hasSpellCards &&
		'negative' in currentSpecialGuestSpellCards &&
		!checkLengthEmpty<unknown>(currentSpecialGuestSpellCards.negative);
	const hasPositiveSpellCards =
		hasSpellCards &&
		'positive' in currentSpecialGuestSpellCards &&
		!checkLengthEmpty<unknown>(currentSpecialGuestSpellCards.positive);
	const currentSpecialGuestFoodOrderTexts = resolveOrderTexts(
		currentSpecialGuestOrderTexts.food,
		(tagId) =>
			t('guests.info.orderTextFallback.food', {
				tag: getFoodTagLabel(tagId),
			}),
		currentSpecialGuestPositiveTags.filter(
			(tagId) => !isPopularTrendTag(tagId)
		)
	);
	const hasFoodOrderTexts = currentSpecialGuestFoodOrderTexts.length > 0;
	const hasBeverageOrderTexts =
		currentSpecialGuestOrderTexts.beverage.length > 0;
	const hasOrderTexts = hasFoodOrderTexts || hasBeverageOrderTexts;
	const cardInfoActionSections: ReadonlyArray<TGuestCardInfoSectionKey> = [
		...(hasBondRewards ? (['bond'] as const) : []),
		...(hasSpellCards ? (['card'] as const) : []),
		...(checkLengthEmpty(currentSpecialGuestChat)
			? []
			: (['chat'] as const)),
		'rating',
	];

	const defaultExpandedKeys = hasBondRewards
		? hasSpellCards
			? DEFAULT_EXPANDED_KEYS_WITH_BOND_AND_CARD
			: DEFAULT_EXPANDED_KEYS_WITH_BOND
		: hasSpellCards
			? DEFAULT_EXPANDED_KEYS_WITH_CARD
			: DEFAULT_EXPANDED_KEYS;

	const getLabel = (type: TRewardLabelType) =>
		t('guests.info.viewItemTip', {
			type: tAppShell(REWARD_TYPE_MESSAGE_KEYS[type]),
		});
	const tachieLabel = t('guests.info.tachieLabel');
	const shouldPadTachieLabel = tachieLabel.endsWith(' ');

	return (
		<InfoButtonBase
			cardInfoActionContainer={cardInfoActionContainer}
			cardInfoActionSections={cardInfoActionSections}
			defaultExpandedKeys={defaultExpandedKeys}
			overlayId="special-guest.info"
			supportGuest={supportGuest}
			onButtonPress={handleButtonPress}
		>
			<AccordionItem
				key="description"
				aria-label={t('guests.info.introAria', {
					name: currentSpecialGuestName,
				})}
				textValue={currentSpecialGuestName}
				title={<InfoSectionTitle title={currentSpecialGuestName} />}
				classNames={DESCRIPTION_CLASS_NAMES}
			>
				<div className="flex flex-wrap items-center gap-x-4 gap-y-1">
					<p>
						<span className="font-semibold">
							{t('guests.info.idLabel')}
						</span>
						<Price showSymbol={false}>{currentSpecialGuest}</Price>
					</p>
					<p className="flex items-center">
						<span
							className={cn('font-semibold', {
								'pe-1': shouldPadTachieLabel,
							})}
						>
							{tachieLabel}
						</span>
						<Popover
							placement={placement}
							showArrow={placement === 'bottom'}
						>
							<PopoverTrigger>
								<span
									role="button"
									tabIndex={0}
									className={cn(
										'underline-dotted-offset2 inline-flex cursor-pointer items-center',
										CLASSNAME_FOCUS_VISIBLE_OUTLINE
									)}
								>
									<Sprite
										target="special_guest"
										recordId={currentSpecialGuest}
										size={1.25}
										className="mr-0.5 rounded-full"
									/>
									{t('guests.info.viewTachie')}
								</span>
							</PopoverTrigger>
							<PopoverContent>
								<LoginGateProtectedContent variant="tachie">
									<Tachie
										alt={currentSpecialGuestName}
										src={getSpecialGuestTachiePath(
											currentSpecialGuest
										)}
										width={240}
									/>
								</LoginGateProtectedContent>
							</PopoverContent>
						</Popover>
					</p>
					<SpecialGuestMapLinks
						guest={currentSpecialGuest}
						renderLink={(link, index) =>
							index === 0 ? (
								link
							) : (
								<LoginGateProtectedContent as="span">
									{link}
								</LoginGateProtectedContent>
							)
						}
					/>
				</div>
				<div className="text-small">
					<LoginGateList
						countKind="levels"
						items={[1, 3, 5].flatMap((level, index) => {
							const text = currentSpecialGuestDescription[index];
							return text === null || text === undefined
								? []
								: [{ level, text }];
						})}
						maxHeight="none"
						renderItem={({ level, text }) => (
							<p key={level}>
								<span className="font-semibold">
									Lv.{level}
									{t('guests.info.levelSeparator')}
								</span>
								{text}
							</p>
						)}
					/>
				</div>
			</AccordionItem>
			{hasBondRewards ? (
				<AccordionItem
					key="bond"
					aria-label={t('guests.info.bondAria', {
						name: currentSpecialGuestName,
					})}
					title={t('guests.info.bond')}
					classNames={BOND_CLASS_NAMES}
				>
					<div className="grid grid-cols-2 content-start gap-1">
						{bondFoods.map(({ id, level, name }) => (
							<p key={id} className="flex items-center">
								<LevelLabel level={level} />
								<LoginGateProtectedContent
									as="span"
									className="inline-flex"
								>
									<Tooltip
										showArrow
										content={getLabel('料理')}
										placement="right"
									>
										<PressElement
											onPress={() => {
												openWindow('foods', id, name);
											}}
											aria-label={getLabel('料理')}
											role="button"
											tabIndex={0}
											className={cn(
												'underline-dotted-offset2 inline-flex cursor-pointer items-center',
												CLASSNAME_FOCUS_VISIBLE_OUTLINE
											)}
										>
											<LoginGateProtectedContent
												as="span"
												className="inline-flex"
												variant="icon"
											>
												<Sprite
													target="food"
													recordId={id}
													size={1.25}
													className="mr-0.5"
												/>
											</LoginGateProtectedContent>
											{name}
										</PressElement>
									</Tooltip>
								</LoginGateProtectedContent>
							</p>
						))}
						{bondGeneralItems.map(({ id, level, name }) => (
							<p key={id} className="flex items-center">
								<LevelLabel level={level} />
								<LoginGateProtectedContent
									as="span"
									className="inline-flex"
								>
									<Tooltip
										showArrow
										content={getLabel('道具')}
										placement="right"
									>
										<PressElement
											onPress={() => {
												openWindow('items', id, name);
											}}
											aria-label={getLabel('道具')}
											role="button"
											tabIndex={0}
											className={cn(
												'underline-dotted-offset2 inline-flex cursor-pointer items-center',
												CLASSNAME_FOCUS_VISIBLE_OUTLINE
											)}
										>
											<LoginGateProtectedContent
												as="span"
												className="inline-flex"
												variant="icon"
											>
												<Sprite
													target="item"
													recordId={id}
													size={1.25}
													className="mr-0.5"
												/>
											</LoginGateProtectedContent>
											{name}
										</PressElement>
									</Tooltip>
								</LoginGateProtectedContent>
							</p>
						))}
						{bondCooker !== null && (
							<p className="flex items-center">
								<LevelLabel level={5} />
								<LoginGateProtectedContent
									as="span"
									className="inline-flex"
								>
									<Tooltip
										showArrow
										content={getLabel('厨具')}
										placement="right"
									>
										<PressElement
											onPress={() => {
												openWindow(
													'cookers',
													bondCooker.id,
													bondCooker.name
												);
											}}
											aria-label={getLabel('厨具')}
											role="button"
											tabIndex={0}
											className={cn(
												'underline-dotted-offset2 inline-flex cursor-pointer items-center',
												CLASSNAME_FOCUS_VISIBLE_OUTLINE
											)}
										>
											<LoginGateProtectedContent
												as="span"
												className="inline-flex"
												variant="icon"
											>
												<Sprite
													target="cooker"
													recordId={bondCooker.id}
													size={1.25}
													className="mr-0.5"
												/>
											</LoginGateProtectedContent>
											{bondCooker.name}
										</PressElement>
									</Tooltip>
								</LoginGateProtectedContent>
							</p>
						)}
						{bondClothes !== null && (
							<p className="flex items-center">
								<LevelLabel level={5} />
								<LoginGateProtectedContent
									as="span"
									className="inline-flex"
								>
									<Tooltip
										showArrow
										content={getLabel('衣服')}
										placement="right"
									>
										<PressElement
											onPress={() => {
												openWindow(
													'clothes',
													bondClothes.id,
													bondClothes.name
												);
											}}
											aria-label={getLabel('衣服')}
											role="button"
											tabIndex={0}
											className={cn(
												'underline-dotted-offset2 inline-flex cursor-pointer items-center',
												CLASSNAME_FOCUS_VISIBLE_OUTLINE
											)}
										>
											<LoginGateProtectedContent
												as="span"
												className="inline-flex"
												variant="icon"
											>
												<Sprite
													target="clothes"
													recordId={bondClothes.id}
													size={1.25}
													className="mr-0.5"
												/>
											</LoginGateProtectedContent>
											{bondClothes.name}
										</PressElement>
									</Tooltip>
								</LoginGateProtectedContent>
							</p>
						)}
						{bondDecorations.map(({ id, level, name }) => (
							<p key={id} className="flex items-center">
								<LevelLabel level={level} />
								<LoginGateProtectedContent
									as="span"
									className="inline-flex"
								>
									<Tooltip
										showArrow
										content={getLabel('摆件')}
										placement="right"
									>
										<PressElement
											onPress={() => {
												openWindow(
													'decorations',
													id,
													name
												);
											}}
											aria-label={getLabel('摆件')}
											role="button"
											tabIndex={0}
											className={cn(
												'underline-dotted-offset2 inline-flex cursor-pointer items-center',
												CLASSNAME_FOCUS_VISIBLE_OUTLINE
											)}
										>
											<LoginGateProtectedContent
												as="span"
												className="inline-flex"
												variant="icon"
											>
												<Sprite
													target="decoration"
													recordId={id}
													size={1.25}
													className="mr-0.5"
												/>
											</LoginGateProtectedContent>
											{name}
										</PressElement>
									</Tooltip>
								</LoginGateProtectedContent>
							</p>
						))}
						{currentSpecialGuestCollection && (
							<p className="flex items-center leading-5">
								<LevelLabel level={5} />
								<LoginGateProtectedContent as="span">
									{t('guests.info.gatherPlace', {
										place: currentSpecialGuestMainPlace,
									})}
								</LoginGateProtectedContent>
							</p>
						)}
						{bondPartner !== null && (
							<p className="flex items-center">
								<LevelLabel
									level={tAppShell('appShell.nav.partners')}
								/>
								<LoginGateProtectedContent
									as="span"
									className="inline-flex"
								>
									<Tooltip
										showArrow
										content={getLabel('伙伴')}
										placement="right"
									>
										<PressElement
											onPress={() => {
												openWindow(
													'partners',
													bondPartner.id,
													bondPartner.name
												);
											}}
											aria-label={getLabel('伙伴')}
											role="button"
											tabIndex={0}
											className={cn(
												'underline-dotted-offset2 inline-flex cursor-pointer items-center',
												CLASSNAME_FOCUS_VISIBLE_OUTLINE
											)}
										>
											<LoginGateProtectedContent
												as="span"
												className="inline-flex"
												variant="icon"
											>
												<Sprite
													target="partner"
													recordId={bondPartner.id}
													size={1.25}
													className="mr-0.5 rounded-full"
												/>
											</LoginGateProtectedContent>
											{bondPartner.name}
										</PressElement>
									</Tooltip>
								</LoginGateProtectedContent>
							</p>
						)}
					</div>
				</AccordionItem>
			) : null}
			{hasSpellCards ? (
				<AccordionItem
					key="card"
					aria-label={t('guests.info.spellCardsAria', {
						name: currentSpecialGuestName,
					})}
					title={t('guests.info.spellCards')}
					classNames={DESCRIPTION_CLASS_NAMES}
				>
					{hasPositiveSpellCards && (
						<div className="space-y-1">
							<p className="text-large font-semibold text-exgood-border dark:text-exgood">
								{t('guests.info.spellCardPositive')}
							</p>
							<div className="space-y-1.5">
								{currentSpecialGuestSpellCards.positive.map(
									({ description, name }, index) => (
										<div
											key={index}
											className="space-y-0.5"
										>
											<p className="font-medium">
												{name}
											</p>
											<LoginGateProtectedContent className="ml-4 text-small">
												{description
													.split(LABEL_MAP.br)
													.map((text, line) => (
														<p
															key={`${index}-${line}`}
														>
															{text}
														</p>
													))}
											</LoginGateProtectedContent>
										</div>
									)
								)}
							</div>
						</div>
					)}
					{hasNegativeSpellCards && (
						<div
							className={cn('space-y-1', {
								'!mt-2': hasPositiveSpellCards,
							})}
						>
							<p className="text-large font-semibold text-bad dark:text-bad-border">
								{t('guests.info.spellCardNegative')}
							</p>
							<div className="space-y-1.5">
								{currentSpecialGuestSpellCards.negative.map(
									({ description, name }, index) => (
										<div
											key={index}
											className="space-y-0.5"
										>
											<p className="font-medium">
												{name}
											</p>
											<LoginGateProtectedContent className="ml-4 text-small">
												{description
													.split(LABEL_MAP.br)
													.map((text, line) => (
														<p
															key={`${index}-${line}`}
														>
															{text}
														</p>
													))}
											</LoginGateProtectedContent>
										</div>
									)
								)}
							</div>
						</div>
					)}
				</AccordionItem>
			) : null}
			{hasOrderTexts ? (
				<AccordionItem
					key="orders"
					aria-label={t('guests.info.orderTextsAria', {
						name: currentSpecialGuestName,
					})}
					title={t('guests.info.orderTexts')}
					classNames={ORDER_TEXTS_CLASS_NAMES}
				>
					{hasFoodOrderTexts && (
						<OrderTextGroup
							getTagLabel={getFoodTagLabel}
							items={currentSpecialGuestFoodOrderTexts}
							label={t('guests.tagType.food')}
							tagStyle={SPECIAL_GUEST_TAG_STYLE.positive}
						/>
					)}
					{hasBeverageOrderTexts && (
						<OrderTextGroup
							getTagLabel={getBeverageTagLabel}
							items={currentSpecialGuestOrderTexts.beverage}
							label={t('guests.tagType.beverage')}
							tagStyle={SPECIAL_GUEST_TAG_STYLE.beverage}
						/>
					)}
				</AccordionItem>
			) : null}
			{checkLengthEmpty(currentSpecialGuestChat) ? null : (
				<AccordionItem
					key="chat"
					aria-label={t('guests.info.chat')}
					title={t('guests.info.chat')}
					classNames={CHAT_CLASS_NAMES}
				>
					<LoginGateList
						countKind="dialogues"
						items={currentSpecialGuestChat}
						renderContainer={(rows) => <Ol>{rows}</Ol>}
						renderItem={(chat, index) => (
							<li key={index}>{chat}</li>
						)}
					/>
				</AccordionItem>
			)}
			<AccordionItem
				key="rating"
				aria-label={t('guests.info.ratingConversations')}
				title={t('guests.info.ratingConversations')}
				classNames={RATING_CLASS_NAMES}
			>
				{Object.entries(GUEST_EVALUATION_KEY_MAP).map(
					([evaluation, evaluationKey], index) => {
						const specialGuestEvaluation =
							currentSpecialGuestEvaluation[evaluationKey];
						if (evaluationKey in GUEST_RATING_MAP) {
							return (
								<div
									key={index}
									className="flex items-center gap-3 px-1"
								>
									<Avatar
										isBordered
										showFallback
										color={evaluationKey as TRatingKey}
										fallback={<div />}
										radius="sm"
										classNames={RATING_AVATAR_CLASS_NAMES}
									/>
									<div>
										<p className="font-semibold">
											{getEvaluationLabelByText(
												evaluation
											)}
											{evaluationKey === 'exbad' &&
											hasNegativeSpellCards ? (
												<span className="font-normal">
													{t(
														'guests.info.releaseNegative'
													)}
												</span>
											) : evaluationKey === 'exgood' &&
											  hasPositiveSpellCards ? (
												<span className="font-normal">
													{t(
														'guests.info.releasePositive'
													)}
												</span>
											) : null}
										</p>
										{specialGuestEvaluation !== null && (
											<p>
												<LoginGateProtectedContent as="span">
													{specialGuestEvaluation}
												</LoginGateProtectedContent>
											</p>
										)}
									</div>
								</div>
							);
						}
						return specialGuestEvaluation === null ? null : (
							<p key={index}>
								<span className="font-semibold">
									{getEvaluationLabelByText(evaluation)}
									{t('guests.info.evaluationSeparator')}
								</span>
								<LoginGateProtectedContent as="span">
									{specialGuestEvaluation}
								</LoginGateProtectedContent>
							</p>
						);
					}
				)}
			</AccordionItem>
			<AccordionItem
				key="help"
				aria-label={t('guests.info.help')}
				title={t('guests.info.help')}
				classNames={DESCRIPTION_CLASS_NAMES}
			>
				<div>
					<p className="font-semibold">
						{t('guests.info.mealSection')}
					</p>
					<Ol className="text-small">
						<li>{t('guests.info.help.special.p1')}</li>
						<li>{t('guests.info.help.special.p2')}</li>
						<li>{t('guests.info.help.special.p3')}</li>
						<li>{t('guests.info.help.special.p4')}</li>
						<li>{t('guests.info.help.special.p5')}</li>
					</Ol>
				</div>
				<div>
					<p className="font-semibold">
						{t('guests.info.shortcutsSection')}
					</p>
					<Ol className="text-small">
						<li>
							<span className="hidden md:inline">
								{t('guests.info.help.shortcutSettings')}
							</span>
							<span className="md:hidden">
								{t('guests.info.help.shortcutSettingsMobile')}
							</span>
							{t(
								'guests.info.help.shortcutSettingsSuffixSpecial'
							)}
						</li>
						<li>{t('guests.info.help.shortcutSearch')}</li>
					</Ol>
				</div>
			</AccordionItem>
		</InfoButtonBase>
	);
});
