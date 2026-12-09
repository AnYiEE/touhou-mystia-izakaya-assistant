import {
	faChevronDown,
	faMagnifyingGlass,
	faTags,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Autocomplete, AutocompleteItem } from '@heroui/autocomplete';
import { Select, SelectItem } from '@heroui/select';
import { type Selection, type SortDescriptor } from '@heroui/table';
import { cn } from '@heroui/theme';
import { memo, useCallback, useMemo } from 'react';

import { useDesignPreferences } from '@/design/preferences/DesignPreferencesContext';
import Button from '@/design/ui/components/button';
import Dropdown, {
	DropdownItem,
	DropdownMenu,
	DropdownTrigger,
} from '@/design/ui/components/dropdown';
import FontAwesomeIconButton from '@/design/ui/components/fontAwesomeIconButton';
import Popover, {
	PopoverContent,
	PopoverTrigger,
} from '@/design/ui/components/popover';
import Tooltip from '@/design/ui/components/tooltip';
import { useMotionProps } from '@/design/ui/hooks/useMotionProps';
import { useReducedMotion } from '@/design/ui/hooks/useReducedMotion';

import { getDlcLabel } from '@/domain/availability/localizedLabels';
import { DLC_LABEL_MAP } from '@/domain/availability/messages';
import { IngredientCatalog } from '@/domain/catalog/food/IngredientCatalog';
import { CookerCatalog } from '@/domain/catalog/items/CookerCatalog';
import { getCookerTypeLabel } from '@/domain/catalog/localizedCategoryLabels';
import { DYNAMIC_FOOD_TAG_MAP } from '@/domain/data/tags/tagFacts';
import type { TFoodTagId } from '@/domain/data/tags/types';

import { trackEvent } from '@/features/analytics/client/trackEvent';
import { createGuestEntityTrackLabel } from '@/features/catalog/guests/shared/client/analytics/guestTrackLabel';
import FoodTableActionButton from '@/features/catalog/guests/shared/client/components/foodTableActionButton';
import FoodTableShell from '@/features/catalog/guests/shared/client/components/foodTableShell';
import TagGroup from '@/features/catalog/guests/shared/client/components/tagGroup';
import type { TFoodSuitabilityRow } from '@/features/catalog/guests/shared/contracts';
import { catalogGuestsMessages } from '@/features/catalog/guests/shared/messages';
import {
	type ITableSortDescriptor,
	type TFoodTableColumnKey,
	type TFoodTableSortKey,
	foodTableColumns,
} from '@/features/catalog/guests/shared/state/tableDescriptors';
import { foodTagSelectionAdapter } from '@/features/catalog/guests/shared/state/tagSelectionAdapter';
import { specialGuestStore } from '@/features/catalog/guests/special/client/state/store';
import { SPECIAL_GUEST_TAG_STYLE } from '@/features/catalog/presentation/tagStyles';
import Price from '@/features/catalog/shared/client/components/Price';
import Sprite from '@/features/catalog/shared/client/components/Sprite';
import Tags from '@/features/catalog/shared/client/components/Tags';
import { useTrackedSearchChange } from '@/features/catalog/shared/client/hooks/useTrackedSearchChange';
import {
	compareFoodTagLabels,
	getFoodTagLabel,
} from '@/features/catalog/shared/client/localization/tagLabels';
import { useViewInNewWindow } from '@/features/itemSharing/client/hooks/useViewInNewWindow';
import { globalStore } from '@/features/preferences/client/state/globalPersistenceStore';
import { useVibrate } from '@/features/preferences/client/useVibrate';

import { isChineseLocale } from '@/shared/i18n/locale';
import { useI18n } from '@/shared/i18n/useI18n';
import { checkLengthEmpty } from '@/shared/utilities/collections/check';

const cookerCatalog = CookerCatalog.getInstance();
const FOOD_AUTOCOMPLETE_ITEM_CLASS_NAMES = {
	base: '[&>span+span]:hidden [&>span]:inline-flex',
} as const;
const FOOD_TABLE_DISABLED_KEYS = [
	'action',
	'food',
] as const satisfies ReadonlyArray<TFoodTableColumnKey>;
const TABLE_DROPDOWN_ITEM_CLASSES = {
	base: 'transition-background motion-reduce:transition-none',
} as const;

function FoodTabContent() {
	const { isHighAppearance } = useDesignPreferences();
	const { locale, t } = useI18n(catalogGuestsMessages);
	const isReducedMotion = useReducedMotion();
	const selectMotionProps = useMotionProps('select');
	const openWindow = useViewInNewWindow();
	const vibrate = useVibrate();

	const isEnglish = locale === 'en';

	const currentSpecialGuest = specialGuestStore.shared.guest.id.use();
	const currentPopularTrend =
		specialGuestStore.shared.guest.popularTrend.use();
	const selectedGuestFoodTags =
		specialGuestStore.shared.guest.select.foodTag.use();
	const selectedGuestFoodTagKeys = useMemo(
		() => foodTagSelectionAdapter.toSelectedKeys(selectedGuestFoodTags),
		[selectedGuestFoodTags]
	);
	const hasUnsetPopularTrendFilter =
		currentPopularTrend.tag === null &&
		(selectedGuestFoodTagKeys.has(
			DYNAMIC_FOOD_TAG_MAP.popularNegative.toString()
		) ||
			selectedGuestFoodTagKeys.has(
				DYNAMIC_FOOD_TAG_MAP.popularPositive.toString()
			));

	const currentMealFood = specialGuestStore.shared.recipe.data.use();
	const selectedRecipeId = currentMealFood?.recipeId ?? null;
	const selectedCookerTypes = specialGuestStore.foodTableCookerTypes.use();
	const selectedAvailabilityDlcs =
		specialGuestStore.foodTableAvailabilityDlcs.use();

	const availableFoodCookers = specialGuestStore.availableFoodCookers.use();
	const availableFoodAvailabilityDlcs =
		specialGuestStore.availableFoodAvailabilityDlcs.use();
	const availableFoods = specialGuestStore.availableFoods.use();
	const availableFoodTags = specialGuestStore.availableFoodTags.use();

	const searchValue = specialGuestStore.shared.recipe.searchValue.use();
	const handleSearchValueChange = useTrackedSearchChange(
		'catalog.search.food',
		(value) => {
			vibrate(!value);
			specialGuestStore.onFoodTableSearchValueChange(value);
		},
		searchValue
	);

	const tableCurrentPage = specialGuestStore.shared.recipe.table.page.use();
	const tableRowsPerPage = specialGuestStore.shared.recipe.table.rows.use();
	const tableSelectableRows =
		specialGuestStore.shared.recipe.table.selectableRows.get();
	const tableSortDescriptor =
		specialGuestStore.persistence.recipe.table.sortDescriptor.use();
	const tableVisibleColumns =
		specialGuestStore.shared.recipe.table.columns.use();
	const isNameWidthUncapped =
		!tableVisibleColumns.has('time') &&
		(!tableVisibleColumns.has('cookerType') ||
			!tableVisibleColumns.has('ingredient') ||
			!tableVisibleColumns.has('price') ||
			!tableVisibleColumns.has('suitability'));

	const {
		pagedRows: tableCurrentPageItems,
		sortedRows: tableSortedRows,
		totalPages: tableTotalPages,
	} = specialGuestStore.foodTableRows.use();

	const tableHeaderColumns = useMemo(
		() =>
			foodTableColumns.filter(({ key }) => tableVisibleColumns.has(key)),
		[tableVisibleColumns]
	);

	const tableSelectedKeys = useMemo(
		() =>
			new Set<number>(
				selectedRecipeId === null ? [] : [selectedRecipeId]
			),
		[selectedRecipeId]
	);

	const renderTableCell = useCallback(
		(foodRow: TFoodSuitabilityRow, columnKey: TFoodTableColumnKey) => {
			const {
				cookTime,
				cookerType,
				id: food,
				ingredients,
				matchedPositiveTags,
				name,
				positiveTags,
				price,
				recipeId,
				suitability,
			} = foodRow;
			const matchedNegativeTags = foodRow.matchedNegativeTags ?? [];
			const cookerTypeLabel = getCookerTypeLabel(cookerType);
			const ingredientEntries = ingredients.map((id) => ({
				id,
				name: IngredientCatalog.getInstance().getDisplayPropsById(
					id,
					'name'
				),
			}));

			if (currentSpecialGuest === null) {
				return null;
			}

			const { negative: negativeTagStyle, positive: positiveTagStyle } =
				SPECIAL_GUEST_TAG_STYLE;

			const tags = (
				<TagGroup>
					{positiveTags.toSorted(compareFoodTagLabels).map((tag) => {
						const tagLabel = getFoodTagLabel(tag);
						const isNegativeTagMatched =
							matchedNegativeTags.includes(tag);
						const isPositiveTagMatched =
							matchedPositiveTags.includes(tag);
						const isTagMatched =
							isNegativeTagMatched || isPositiveTagMatched;
						const tagStyle = isNegativeTagMatched
							? negativeTagStyle
							: isPositiveTagMatched
								? positiveTagStyle
								: undefined;
						const tagType = isNegativeTagMatched
							? 'negative'
							: isPositiveTagMatched
								? 'positive'
								: null;
						return (
							<Tags.Tag
								key={tag}
								tag={tagLabel}
								tagStyle={tagStyle}
								tagType={tagType}
								className={cn({ 'opacity-50': !isTagMatched })}
							/>
						);
					})}
				</TagGroup>
			);

			switch (columnKey) {
				case 'food': {
					const label = t('guests.table.viewFoodTip', { name });
					return (
						<div className="flex min-w-0 items-center">
							<Tooltip
								showArrow
								content={label}
								placement="right"
								size="sm"
							>
								<Sprite
									target="food"
									recordId={food}
									size={2}
									onPress={() => {
										openWindow('foods', food);
									}}
									aria-label={label}
									role="button"
									className="mr-1 shrink-0 md:mr-2"
								/>
							</Tooltip>
							<div className="min-w-0 flex-1">
								<div className="flex min-w-0 items-center whitespace-nowrap">
									<span
										className={cn(
											'max-w-[76px] truncate text-small font-medium sm:max-w-[7.5rem] lg:max-w-max xl:max-w-[6rem]',
											isNameWidthUncapped &&
												'max-w-max sm:max-w-max xl:max-w-max'
										)}
									>
										{name}
									</span>
									<span className="ml-0.5 shrink-0">
										<Popover
											showArrow
											offset={10}
											size="sm"
										>
											<Tooltip
												showArrow
												content={tags}
												offset={5}
												placement="right"
												size="sm"
											>
												<span className="inline-flex">
													<PopoverTrigger>
														<FontAwesomeIconButton
															icon={faTags}
															variant="light"
															aria-label={t(
																'guests.tagColumn.foodAria'
															)}
															className="inline h-4 w-4 min-w-0 scale-75 text-default-400 data-[hover=true]:bg-transparent data-[pressed=true]:bg-transparent data-[hover=true]:opacity-hover data-[pressed=true]:opacity-hover"
														/>
													</PopoverTrigger>
												</span>
											</Tooltip>
											<PopoverContent>
												{tags}
											</PopoverContent>
										</Popover>
									</span>
								</div>
								{(tableVisibleColumns.has('cookerType') ||
									tableVisibleColumns.has('ingredient')) && (
									<div
										className={cn(
											'mt-0.5 flex min-w-0 items-center gap-0.5 overflow-hidden sm:gap-1 md:hidden',
											((tableVisibleColumns.has(
												'cookerType'
											) &&
												ingredientEntries.length > 4) ||
												!tableVisibleColumns.has(
													'ingredient'
												)) &&
												'-ml-1 sm:ml-0'
										)}
									>
										{tableVisibleColumns.has(
											'cookerType'
										) && (
											<Sprite
												target="cooker"
												recordId={cookerCatalog.getIdByTypeAndSeries(
													cookerType,
													0
												)}
												size={1}
												aria-label={cookerTypeLabel}
											/>
										)}
										{tableVisibleColumns.has(
											'ingredient'
										) && (
											<span className="flex shrink-0 items-center">
												{ingredientEntries.map(
													(
														{
															id,
															name: ingredient,
														},
														index
													) => (
														<Sprite
															key={`${id}-${index}`}
															target="ingredient"
															recordId={id}
															size={1}
															onPress={() => {
																openWindow(
																	'ingredients',
																	id
																);
															}}
															aria-label={t(
																'guests.savedMeal.viewIngredientTip',
																{
																	name: ingredient,
																}
															)}
															role="button"
														/>
													)
												)}
											</span>
										)}
									</div>
								)}
							</div>
						</div>
					);
				}
				case 'cookerType':
					return (
						<div className="flex">
							<Tooltip
								showArrow
								content={cookerTypeLabel}
								placement="left"
								size="sm"
							>
								<Sprite
									target="cooker"
									recordId={cookerCatalog.getIdByTypeAndSeries(
										cookerType,
										0
									)}
									size={1.5}
								/>
							</Tooltip>
						</div>
					);
				case 'ingredient':
					return (
						<div
							className={cn(
								'flex flex-nowrap',
								!isChineseLocale(locale) &&
									'xl:max-w-[4.5rem] xl:flex-wrap'
							)}
						>
							{ingredientEntries.map(
								({ id, name: ingredient }, index) => {
									const ingredientLabel = t(
										'guests.savedMeal.viewIngredientTip',
										{ name: ingredient }
									);
									return (
										<Tooltip
											key={`${id}-${index}`}
											showArrow
											content={ingredientLabel}
											size="sm"
										>
											<Sprite
												target="ingredient"
												recordId={id}
												size={1.5}
												onPress={() => {
													openWindow(
														'ingredients',
														id
													);
												}}
												aria-label={ingredientLabel}
												role="button"
											/>
										</Tooltip>
									);
								}
							)}
						</div>
					);
				case 'price':
					return (
						<div className="flex">
							<Price>{price}</Price>
						</div>
					);
				case 'suitability':
					return (
						<div className="flex">
							{suitability === Infinity ||
							suitability === -Infinity ? (
								t('guests.foodTable.fixedRating')
							) : (
								<Price showSymbol={false}>{suitability}</Price>
							)}
						</div>
					);
				case 'time':
					return (
						<div className="flex whitespace-nowrap tabular-nums">
							{cookTime.min}
							<span className="mx-0.5">-</span>
							{t('guests.foodTable.seconds', {
								seconds: cookTime.max,
							})}
						</div>
					);
				case 'action':
					return (
						<FoodTableActionButton
							ingredients={ingredients}
							onSelect={() => {
								vibrate();
								trackEvent(
									trackEvent.category.select,
									'catalog.recipe.select',
									createGuestEntityTrackLabel(
										'special',
										currentSpecialGuest,
										'recipe',
										recipeId
									)
								);
								specialGuestStore.onFoodTableAction(recipeId);
							}}
						/>
					);
			}
		},
		[
			currentSpecialGuest,
			isNameWidthUncapped,
			locale,
			openWindow,
			t,
			tableVisibleColumns,
			vibrate,
		]
	);

	const tableToolbar = useMemo(
		() => (
			<div className="flex flex-col gap-2">
				<div
					className={cn(
						'flex flex-col justify-between gap-x-3 gap-y-2',
						{
							'md:flex-row': !isEnglish,
							'md:flex-row xl:flex-col 3xl:flex-row': isEnglish,
						}
					)}
				>
					<div
						className={cn('grid grid-cols-2 items-end gap-3', {
							'md:flex md:flex-1': !isEnglish,
							'md:flex md:flex-1 xl:grid xl:flex-none 3xl:flex 3xl:flex-1':
								isEnglish,
						})}
					>
						<Autocomplete
							allowsCustomValue
							defaultItems={availableFoods}
							disableAnimation={isReducedMotion}
							inputValue={searchValue}
							isVirtualized={false}
							placeholder={t('guests.search.namePlaceholder')}
							size="sm"
							startContent={
								<FontAwesomeIcon
									icon={faMagnifyingGlass}
									className="pointer-events-none"
								/>
							}
							variant="flat"
							onInputChange={handleSearchValueChange}
							aria-label={t('guests.foodSearch.nameAria')}
							title={t('guests.foodSearch.nameAria')}
							popoverProps={{
								motionProps: selectMotionProps,
								shouldCloseOnScroll: false,
							}}
							classNames={{
								base: cn(
									'data-[slot="input-wrapper"]:[&_div]:!bg-default/40 data-[slot="input-wrapper"]:data-[hover=true]:[&_div]:opacity-hover data-[slot="input-wrapper"]:[&_div]:transition-opacity data-[slot="input-wrapper"]:[&_div]:!duration-200 motion-reduce:data-[slot="input-wrapper"]:[&_div]:transition-none',
									{ 'backdrop-blur': isHighAppearance }
								),
								listboxWrapper:
									'[&_li]:transition-background data-[hover=true]:[&_li]:!bg-default/40 motion-reduce:[&_li]:transition-none',
								popoverContent: cn({
									'bg-content1/70 backdrop-blur-lg':
										isHighAppearance,
								}),
							}}
						>
							{({ id, name }) => (
								<AutocompleteItem
									key={id.toString()}
									textValue={name}
									classNames={
										FOOD_AUTOCOMPLETE_ITEM_CLASS_NAMES
									}
								>
									<span className="inline-flex items-center">
										<Sprite
											target="food"
											recordId={id}
											size={1}
										/>
										<span className="ml-1">{name}</span>
									</span>
								</AutocompleteItem>
							)}
						</Autocomplete>
						<Select
							disableAnimation={isReducedMotion}
							isVirtualized={false}
							items={availableFoodTags}
							placeholder={t('guests.search.tagPlaceholder')}
							selectedKeys={selectedGuestFoodTagKeys}
							size="sm"
							startContent={<FontAwesomeIcon icon={faTags} />}
							variant="flat"
							onSelectionChange={(selection) => {
								trackEvent(
									trackEvent.category.click,
									'catalog.filter.foodTags',
									`specialGuest:${selection === 'all' ? 'all' : [...selection].map(String).sort().join(',') || 'none'}`
								);
								specialGuestStore.onFoodTableSelectedPositiveTagsChange(
									selection
								);
							}}
							aria-label={t('guests.foodSearch.tagAria')}
							title={t('guests.foodSearch.tagAria')}
							popoverProps={{
								motionProps: selectMotionProps,
								shouldCloseOnScroll: false,
							}}
							classNames={{
								base: 'w-full',
								listboxWrapper:
									'[&_li]:transition-background focus:[&_li]:!bg-default/40 data-[focus=true]:[&_li]:!bg-default/40 data-[hover=true]:[&_li]:!bg-default/40 motion-reduce:[&_li]:transition-none',
								popoverContent: cn({
									'bg-content1/70 backdrop-blur-lg':
										isHighAppearance,
								}),
								trigger: cn(
									'bg-default/40 transition-opacity data-[hover=true]:bg-default/40 data-[hover=true]:opacity-hover data-[pressed=true]:opacity-hover motion-reduce:transition-none',
									{ 'backdrop-blur': isHighAppearance }
								),
							}}
						>
							{({ value }) => (
								<SelectItem key={value.toString()}>
									{getFoodTagLabel(value as TFoodTagId)}
								</SelectItem>
							)}
						</Select>
					</div>
					<div
						className={cn('grid grid-cols-3 gap-3', {
							'md:flex md:w-auto': !isEnglish,
							'md:flex md:w-auto xl:grid 3xl:flex 3xl:w-auto':
								isEnglish,
						})}
					>
						<Dropdown showArrow>
							<DropdownTrigger>
								<Button
									endContent={
										<FontAwesomeIcon icon={faChevronDown} />
									}
									size="sm"
									variant="light"
									className={cn(
										'bg-default/40 shadow-sm data-[hover=true]:bg-default/40 data-[pressed=true]:bg-default/40 data-[hover=true]:opacity-hover data-[pressed=true]:opacity-hover',
										{
											'backdrop-blur': isHighAppearance,
											'ring-2 ring-default':
												!checkLengthEmpty(
													selectedCookerTypes
												),
										}
									)}
								>
									{t('guests.table.column.cookerType')}
								</Button>
							</DropdownTrigger>
							<DropdownMenu
								closeOnSelect={false}
								items={availableFoodCookers}
								selectedKeys={selectedCookerTypes}
								selectionMode="multiple"
								variant="flat"
								onSelectionChange={(selection) => {
									trackEvent(
										trackEvent.category.click,
										'catalog.filter.foodCookerTypes',
										`specialGuest:${selection === 'all' ? 'all' : [...selection].map(String).sort().join(',') || 'none'}`
									);
									specialGuestStore.onFoodTableSelectedCookerTypesChange(
										selection
									);
								}}
								aria-label={t('guests.foodSearch.cookerAria')}
								itemClasses={TABLE_DROPDOWN_ITEM_CLASSES}
							>
								{({ cookerType, id, name }) => (
									<DropdownItem
										key={cookerType.toString()}
										textValue={name}
									>
										<div className="flex items-center">
											<Sprite
												target="cooker"
												recordId={id}
												size={1}
											/>
											<span className="ml-1">{name}</span>
										</div>
									</DropdownItem>
								)}
							</DropdownMenu>
						</Dropdown>
						{availableFoodAvailabilityDlcs.length > 1 && (
							<Dropdown showArrow>
								<DropdownTrigger>
									<Button
										endContent={
											<FontAwesomeIcon
												icon={faChevronDown}
											/>
										}
										size="sm"
										variant="light"
										className={cn(
											'bg-default/40 shadow-sm data-[hover=true]:bg-default/40 data-[pressed=true]:bg-default/40 data-[hover=true]:opacity-hover data-[pressed=true]:opacity-hover',
											{
												'backdrop-blur':
													isHighAppearance,
												'ring-2 ring-default':
													!checkLengthEmpty(
														selectedAvailabilityDlcs
													),
											}
										)}
									>
										{t('guests.filter.acquirableAt')}
									</Button>
								</DropdownTrigger>
								<DropdownMenu
									closeOnSelect={false}
									items={availableFoodAvailabilityDlcs}
									selectedKeys={selectedAvailabilityDlcs}
									selectionMode="multiple"
									variant="flat"
									onSelectionChange={(selection) => {
										trackEvent(
											trackEvent.category.click,
											'catalog.filter.foodDlc',
											`specialGuest:${selection === 'all' ? 'all' : [...selection].map(String).sort().join(',') || 'none'}`
										);
										specialGuestStore.onFoodTableSelectedAvailabilityDlcsChange(
											selection
										);
									}}
									aria-label={t(
										'guests.foodSearch.acquirableAria'
									)}
									itemClasses={TABLE_DROPDOWN_ITEM_CLASSES}
								>
									{({ value }) => (
										<DropdownItem
											key={value.toString()}
											textValue={value.toString()}
										>
											{value === 0
												? getDlcLabel(0)
												: DLC_LABEL_MAP[value]
														.shortLabel ||
													getDlcLabel(value)}
										</DropdownItem>
									)}
								</DropdownMenu>
							</Dropdown>
						)}
						<Dropdown showArrow>
							<DropdownTrigger>
								<Button
									endContent={
										<FontAwesomeIcon icon={faChevronDown} />
									}
									size="sm"
									variant="light"
									className={cn(
										'bg-default/40 shadow-sm data-[hover=true]:bg-default/40 data-[pressed=true]:bg-default/40 data-[hover=true]:opacity-hover data-[pressed=true]:opacity-hover',
										{ 'backdrop-blur': isHighAppearance }
									)}
								>
									{t('guests.table.columnsButton')}
								</Button>
							</DropdownTrigger>
							<DropdownMenu
								disallowEmptySelection
								closeOnSelect={false}
								disabledKeys={FOOD_TABLE_DISABLED_KEYS}
								items={foodTableColumns}
								selectedKeys={tableVisibleColumns}
								selectionMode="multiple"
								variant="flat"
								onSelectionChange={(selection) => {
									trackEvent(
										trackEvent.category.click,
										'catalog.table.changeFoodColumns',
										`specialGuest:${selection === 'all' ? 'all' : [...selection].map(String).sort().join(',') || 'none'}`
									);
									globalStore.onFoodTableColumnsChange(
										selection
									);
								}}
								aria-label={t('guests.table.columnsAria')}
								itemClasses={TABLE_DROPDOWN_ITEM_CLASSES}
							>
								{({ key, labelKey }) => (
									<DropdownItem key={key}>
										{t(labelKey)}
									</DropdownItem>
								)}
							</DropdownMenu>
						</Dropdown>
					</div>
				</div>
				<div className="flex items-center justify-between text-small text-default-700">
					<span className="whitespace-nowrap tabular-nums">
						{t('guests.foodTable.totalRecipes', {
							count: tableSortedRows.length,
						})}
					</span>
					<label className="flex items-center gap-2">
						<span className="cursor-auto whitespace-nowrap">
							{t('guests.table.rowsLabel')}
						</span>
						<Select
							disallowEmptySelection
							disableAnimation={isReducedMotion}
							isVirtualized={false}
							items={tableSelectableRows}
							selectedKeys={tableRowsPerPage}
							size="sm"
							variant="flat"
							onSelectionChange={(selection: Selection) => {
								trackEvent(
									trackEvent.category.click,
									'catalog.table.changeRows',
									`specialGuest:food:${selection === 'all' ? 'all' : [...selection].map(String).sort().join(',') || 'none'}`
								);
								globalStore.onTableRowsPerPageChange(selection);
							}}
							aria-label={t('guests.table.rowsAria')}
							title={t('guests.table.rowsAria')}
							popoverProps={{
								motionProps: selectMotionProps,
								shouldCloseOnScroll: false,
							}}
							classNames={{
								base: 'min-w-16',
								listboxWrapper:
									'[&_li]:transition-background focus:[&_li]:!bg-default/40 data-[focus=true]:[&_li]:!bg-default/40 data-[hover=true]:[&_li]:!bg-default/40 motion-reduce:[&_li]:transition-none',
								popoverContent: cn('min-w-20', {
									'bg-content1/70 backdrop-blur-lg':
										isHighAppearance,
								}),
								trigger: cn(
									'h-6 min-h-6 bg-default/40 transition-opacity data-[hover=true]:bg-default/40 data-[hover=true]:opacity-hover data-[pressed=true]:opacity-hover motion-reduce:transition-none',
									{ 'backdrop-blur': isHighAppearance }
								),
								value: '!text-default-700',
							}}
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
				</div>
			</div>
		),
		[
			availableFoodCookers,
			availableFoodAvailabilityDlcs,
			availableFoods,
			availableFoodTags,
			isEnglish,
			isHighAppearance,
			isReducedMotion,
			handleSearchValueChange,
			selectMotionProps,
			searchValue,
			selectedAvailabilityDlcs,
			selectedCookerTypes,
			selectedGuestFoodTagKeys,
			t,
			tableSortedRows.length,
			tableRowsPerPage,
			tableSelectableRows,
			tableVisibleColumns,
		]
	);
	const handleTablePageChange = useCallback(
		(page: number) => {
			vibrate();
			trackEvent(
				trackEvent.category.click,
				'catalog.table.changeFoodPage',
				`specialGuest:${page}`
			);
			specialGuestStore.onFoodTablePageChange(page);
		},
		[vibrate]
	);
	const handleTableSortChange = useCallback(
		(config: SortDescriptor) => {
			vibrate();
			trackEvent(
				trackEvent.category.click,
				'catalog.table.sortFood',
				`specialGuest:${JSON.stringify(config)}`
			);
			specialGuestStore.onFoodTableSortChange(
				config as ITableSortDescriptor<TFoodTableSortKey>
			);
		},
		[vibrate]
	);

	return (
		<FoodTableShell
			hasUnsetPopularTrendFilter={hasUnsetPopularTrendFilter}
			headerColumns={tableHeaderColumns}
			isHighAppearance={isHighAppearance}
			isReducedMotion={isReducedMotion}
			items={tableCurrentPageItems}
			onPageChange={handleTablePageChange}
			onSortChange={handleTableSortChange}
			page={tableCurrentPage}
			renderCell={renderTableCell}
			selectedKeys={tableSelectedKeys}
			sortDescriptor={tableSortDescriptor as SortDescriptor}
			topContent={tableToolbar}
			totalPages={tableTotalPages}
		/>
	);
}

export default memo(FoodTabContent);
