import { type Selection } from '@heroui/table';

import type { TBeverageId } from '@/domain/data/beverages/types';

import { type TNormalGuestComputedStore } from '@/features/catalog/guests/normal/client/state/createComputedState';
import { applyTableSortChange } from '@/features/catalog/guests/shared/state/applyTableSortChange';
import { type TBeverageTableSortDescriptor } from '@/features/catalog/guests/shared/state/guestPersistenceShape';
import { beverageTagSelectionAdapter } from '@/features/catalog/guests/shared/state/tagSelectionAdapter';

export function createNormalGuestBeverageTableActions(
	currentStore: TNormalGuestComputedStore
) {
	return {
		onBeverageTableAction(beverage: TBeverageId) {
			currentStore.shared.beverage.id.set(beverage);
		},
		onBeverageTablePageChange(page: number) {
			currentStore.shared.beverage.table.page.set(page);
		},
		onBeverageTableSearchValueChange(value: string) {
			currentStore.shared.beverage.searchValue.set(value);
			currentStore.shared.beverage.table.page.set(1);
		},
		onBeverageTableSelectedAvailabilityDlcsChange(dlcs: Selection) {
			currentStore.beverageTableAvailabilityDlcs.set(dlcs);
			currentStore.shared.beverage.table.page.set(1);
		},
		onBeverageTableSelectedTagsChange(tags: Selection) {
			currentStore.shared.guest.select.beverageTag.set(
				beverageTagSelectionAdapter.fromSelection(tags)
			);
			currentStore.shared.beverage.table.page.set(1);
		},
		onBeverageTableSortChange(config: TBeverageTableSortDescriptor) {
			currentStore.shared.beverage.table.page.set(1);
			const sortConfig = config as Required<TBeverageTableSortDescriptor>;
			currentStore.persistence.beverage.table.sortDescriptor.set(
				applyTableSortChange(
					sortConfig,
					currentStore.persistence.beverage.table.sortDescriptor.get()
				)
			);
		},
	};
}
