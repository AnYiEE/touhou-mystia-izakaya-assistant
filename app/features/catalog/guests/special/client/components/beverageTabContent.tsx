import {
	faChevronDown,
	faMagnifyingGlass,
	faPlus,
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

import { trackEvent } from '@/features/analytics/client/trackEvent';
import { createGuestEntityTrackLabel } from '@/features/catalog/guests/shared/client/analytics/guestTrackLabel';
import BeverageTableShell from '@/features/catalog/guests/shared/client/components/beverageTableShell';
import TagGroup from '@/features/catalog/guests/shared/client/components/tagGroup';
import type { TBeverageSuitabilityRow } from '@/features/catalog/guests/shared/contracts';
import { catalogGuestsMessages } from '@/features/catalog/guests/shared/messages';
import {
	type ITableSortDescriptor,
	type TBeverageTableColumnKey,
	type TBeverageTableSortKey,
	beverageTableColumns,
} from '@/features/catalog/guests/shared/state/tableDescriptors';
import { beverageTagSelectionAdapter } from '@/features/catalog/guests/shared/state/tagSelectionAdapter';
import { specialGuestStore } from '@/features/catalog/guests/special/client/state/store';
import { SPECIAL_GUEST_TAG_STYLE } from '@/features/catalog/presentation/tagStyles';
import Price from '@/features/catalog/shared/client/components/Price';
import Sprite from '@/features/catalog/shared/client/components/Sprite';
import Tags from '@/features/catalog/shared/client/components/Tags';
import { useTrackedSearchChange } from '@/features/catalog/shared/client/hooks/useTrackedSearchChange';
import { getBeverageTagLabel } from '@/features/catalog/shared/client/localization/tagLabels';
import { useViewInNewWindow } from '@/features/itemSharing/client/hooks/useViewInNewWindow';
import { globalStore } from '@/features/preferences/client/state/globalPersistenceStore';
import { useVibrate } from '@/features/preferences/client/useVibrate';

import { useI18n } from '@/shared/i18n/useI18n';
import { checkLengthEmpty } from '@/shared/utilities/collections/check';

const BEVERAGE_AUTOCOMPLETE_ITEM_CLASS_NAMES = {
	base: '[&>span+span]:hidden [&>span]:inline-flex',
} as const;
const BEVERAGE_TABLE_DISABLED_KEYS = [
	'action',
	'beverage',
] as const satisfies ReadonlyArray<TBeverageTableColumnKey>;
const TABLE_DROPDOWN_ITEM_CLASSES = {
	base: 'transition-background motion-reduce:transition-none',
} as const;

function BeverageTabContent() {
	const { isHighAppearance } = useDesignPreferences();
	const { t } = useI18n(catalogGuestsMessages);
	const isReducedMotion = useReducedMotion();
	const selectMotionProps = useMotionProps('select');
	const openWindow = useViewInNewWindow();
	const vibrate = useVibrate();

	const currentSpecialGuest = specialGuestStore.shared.guest.id.use();
	const selectedGuestBeverageTag =
		specialGuestStore.shared.guest.select.beverageTag.use();
	const selectedGuestBeverageTagKeys = useMemo(
		() =>
			beverageTagSelectionAdapter.toSelectedKeys(
				selectedGuestBeverageTag
			),
		[selectedGuestBeverageTag]
	);

	const currentBeverage = specialGuestStore.shared.beverage.id.use();
	const selectedAvailabilityDlcs =
		specialGuestStore.beverageTableAvailabilityDlcs.use();

	const availableBeverageAvailabilityDlcs =
		specialGuestStore.availableBeverageAvailabilityDlcs.use();
	const availableBeverages = specialGuestStore.availableBeverages.use();
	const availableBeverageTags = specialGuestStore.availableBeverageTags.use();

	const searchValue = specialGuestStore.shared.beverage.searchValue.use();
	const handleSearchValueChange = useTrackedSearchChange(
		'catalog.search.beverage',
		(value) => {
			vibrate(!value);
			specialGuestStore.onBeverageTableSearchValueChange(value);
		},
		searchValue
	);

	const tableCurrentPage = specialGuestStore.shared.beverage.table.page.use();
	const tableRowsPerPage = specialGuestStore.shared.beverage.table.rows.use();
	const tableSelectableRows =
		specialGuestStore.shared.beverage.table.selectableRows.get();
	const tableSortDescriptor =
		specialGuestStore.persistence.beverage.table.sortDescriptor.use();
	const tableVisibleColumns =
		specialGuestStore.shared.beverage.table.columns.use();

	const {
		pagedRows: tableCurrentPageItems,
		sortedRows: tableSortedRows,
		totalPages: tableTotalPages,
	} = specialGuestStore.beverageTableRows.use();

	const tableHeaderColumns = useMemo(
		() =>
			beverageTableColumns.filter(({ key }) =>
				tableVisibleColumns.has(key)
			),
		[tableVisibleColumns]
	);

	const tableSelectedKeys = useMemo(
		() => new Set(currentBeverage === null ? [] : [currentBeverage]),
		[currentBeverage]
	);

	const renderTableCell = useCallback(
		(
			beverageData: TBeverageSuitabilityRow,
			columnKey: TBeverageTableColumnKey
		) => {
			const {
				id,
				matchedTags,
				name,
				price,
				suitability,
				tags: beverageTags,
			} = beverageData;

			if (currentSpecialGuest === null) {
				return null;
			}

			const { beverage: beverageTagStyle } = SPECIAL_GUEST_TAG_STYLE;

			const tagContent = (
				<TagGroup>
					{beverageTags.map((tag) => {
						const tagName = getBeverageTagLabel(tag);
						const isTagMatched = matchedTags.includes(tag);
						const tagStyle = isTagMatched
							? beverageTagStyle
							: undefined;
						const tagType = isTagMatched ? 'positive' : null;
						return (
							<Tags.Tag
								key={tag}
								tag={tagName}
								tagStyle={tagStyle}
								tagType={tagType}
								className={cn({ 'opacity-50': !isTagMatched })}
							/>
						);
					})}
				</TagGroup>
			);

			switch (columnKey) {
				case 'beverage': {
					const label = t('guests.table.viewBeverageTip', { name });
					return (
						<div className="flex min-w-0 items-center gap-1 md:gap-2">
							<Tooltip
								showArrow
								content={label}
								placement="right"
								size="sm"
							>
								<Sprite
									target="beverage"
									recordId={id}
									size={2}
									onPress={() => {
										openWindow('beverages', id);
									}}
									aria-label={label}
									role="button"
								/>
							</Tooltip>
							<div className="inline-flex min-w-0 flex-1 items-center whitespace-nowrap">
								<span
									className={cn(
										'max-w-[76px] truncate text-small font-medium sm:max-w-[7.5rem] lg:max-w-max',
										tableVisibleColumns.size < 4 &&
											'max-w-max'
									)}
								>
									{name}
								</span>
								<span className="ml-0.5 shrink-0">
									<Popover showArrow offset={10} size="sm">
										<Tooltip
											showArrow
											content={tagContent}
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
															'guests.tagColumn.beverageAria'
														)}
														className="inline h-4 w-4 min-w-0 scale-75 text-default-400 data-[hover=true]:bg-transparent data-[pressed=true]:bg-transparent data-[hover=true]:opacity-hover data-[pressed=true]:opacity-hover"
													/>
												</PopoverTrigger>
											</span>
										</Tooltip>
										<PopoverContent>
											{tagContent}
										</PopoverContent>
									</Popover>
								</span>
							</div>
						</div>
					);
				}
				case 'price':
					return (
						<div className="flex">
							<Price>{price}</Price>
						</div>
					);
				case 'suitability':
					return (
						<div className="flex">
							<Price showSymbol={false}>{suitability}</Price>
						</div>
					);
				case 'action': {
					const label = t('guests.foodAction.selectTip');
					return (
						<div className="flex justify-center">
							<Tooltip
								showArrow
								content={label}
								placement="left"
								size="sm"
							>
								<Button
									isIconOnly
									size="sm"
									variant="light"
									onPress={() => {
										vibrate();
										trackEvent(
											trackEvent.category.select,
											'catalog.beverage.select',
											createGuestEntityTrackLabel(
												'special',
												currentSpecialGuest,
												'beverage',
												id
											)
										);
										specialGuestStore.onBeverageTableAction(
											id
										);
									}}
									aria-label={label}
								>
									<FontAwesomeIcon icon={faPlus} />
								</Button>
							</Tooltip>
						</div>
					);
				}
			}
		},
		[currentSpecialGuest, openWindow, t, tableVisibleColumns.size, vibrate]
	);

	const tableToolbar = useMemo(
		() => (
			<div className="flex flex-col gap-2">
				<div className="flex flex-col justify-between gap-x-3 gap-y-2 md:flex-row">
					<div
						className={cn(
							'grid grid-cols-2 items-end gap-3',
							'md:flex md:flex-1'
						)}
					>
						<Autocomplete
							allowsCustomValue
							defaultItems={availableBeverages}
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
							aria-label={t('guests.beverageSearch.nameAria')}
							title={t('guests.beverageSearch.nameAria')}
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
										BEVERAGE_AUTOCOMPLETE_ITEM_CLASS_NAMES
									}
								>
									<span className="inline-flex items-center">
										<Sprite
											target="beverage"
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
							items={availableBeverageTags}
							placeholder={t('guests.search.tagPlaceholder')}
							selectedKeys={selectedGuestBeverageTagKeys}
							size="sm"
							startContent={<FontAwesomeIcon icon={faTags} />}
							variant="flat"
							onSelectionChange={(selection) => {
								trackEvent(
									trackEvent.category.click,
									'catalog.filter.beverageTags',
									`specialGuest:${selection === 'all' ? 'all' : [...selection].map(String).sort().join(',') || 'none'}`
								);
								specialGuestStore.onBeverageTableSelectedTagsChange(
									selection
								);
							}}
							aria-label={t('guests.beverageSearch.tagAria')}
							title={t('guests.beverageSearch.tagAria')}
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
									{getBeverageTagLabel(value)}
								</SelectItem>
							)}
						</Select>
					</div>
					<div
						className={cn(
							'grid grid-cols-2 gap-3',
							'md:flex md:w-auto'
						)}
					>
						{availableBeverageAvailabilityDlcs.length > 1 && (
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
									items={availableBeverageAvailabilityDlcs}
									selectedKeys={selectedAvailabilityDlcs}
									selectionMode="multiple"
									variant="flat"
									onSelectionChange={(selection) => {
										trackEvent(
											trackEvent.category.click,
											'catalog.filter.beverageDlc',
											`specialGuest:${selection === 'all' ? 'all' : [...selection].map(String).sort().join(',') || 'none'}`
										);
										specialGuestStore.onBeverageTableSelectedAvailabilityDlcsChange(
											selection
										);
									}}
									aria-label={t(
										'guests.beverageSearch.acquirableAria'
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
								disabledKeys={BEVERAGE_TABLE_DISABLED_KEYS}
								items={beverageTableColumns}
								selectedKeys={tableVisibleColumns}
								selectionMode="multiple"
								variant="flat"
								onSelectionChange={(selection) => {
									trackEvent(
										trackEvent.category.click,
										'catalog.table.changeBeverageColumns',
										`specialGuest:${selection === 'all' ? 'all' : [...selection].map(String).sort().join(',') || 'none'}`
									);
									globalStore.onBeverageTableColumnsChange(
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
						{t('guests.beverageTable.totalBeverages', {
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
									`specialGuest:beverage:${selection === 'all' ? 'all' : [...selection].map(String).sort().join(',') || 'none'}`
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
			availableBeverageAvailabilityDlcs,
			availableBeverages,
			availableBeverageTags,
			isHighAppearance,
			isReducedMotion,
			handleSearchValueChange,
			selectMotionProps,
			searchValue,
			selectedAvailabilityDlcs,
			selectedGuestBeverageTagKeys,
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
				'catalog.table.changeBeveragePage',
				`specialGuest:${page}`
			);
			specialGuestStore.onBeverageTablePageChange(page);
		},
		[vibrate]
	);
	const handleTableSortChange = useCallback(
		(config: SortDescriptor) => {
			vibrate();
			trackEvent(
				trackEvent.category.click,
				'catalog.table.sortBeverage',
				`specialGuest:${JSON.stringify(config)}`
			);
			specialGuestStore.onBeverageTableSortChange(
				config as ITableSortDescriptor<TBeverageTableSortKey>
			);
		},
		[vibrate]
	);

	return (
		<BeverageTableShell
			isHighAppearance={isHighAppearance}
			isReducedMotion={isReducedMotion}
			headerColumns={tableHeaderColumns}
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

export default memo(BeverageTabContent);
