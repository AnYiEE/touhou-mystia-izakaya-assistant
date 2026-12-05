import type { TSpecialGuestId } from '@/domain/data/guests/special/types';

import {
	requestOverlayClose,
	requestOverlayOpen,
} from '@/features/overlays/client';
import type { ISpecialGuestPlansStoreContext } from '@/features/specialGuestPlans/client/state/actionContext';

export function createSpecialGuestPlansDrawerActions(
	currentStore: ISpecialGuestPlansStoreContext
) {
	function closeDrawerForNavigation() {
		currentStore.shared.drawer.isOpen.set(false);
		requestOverlayClose('special-guest.plan-drawer');
	}

	return {
		closeDrawer() {
			if (!currentStore.shared.drawer.isOpen.get()) {
				requestOverlayClose('special-guest.plan-drawer');
				return;
			}
			currentStore.shared.drawer.isOpen.set(false);
			requestOverlayClose('special-guest.plan-drawer');
		},
		closeDrawerForNavigation,
		openDrawer() {
			if (currentStore.shared.drawer.isOpen.get()) {
				return;
			}
			requestOverlayOpen('special-guest.plan-drawer', {
				onActivate: () => {
					currentStore.shared.drawer.isOpen.set(true);
				},
			});
		},
		toggleControlsCollapsed() {
			currentStore.shared.drawer.isControlsCollapsed.set(
				(isCollapsed) => !isCollapsed
			);
		},
		toggleSpecialGuestExpanded(specialGuest: TSpecialGuestId) {
			currentStore.shared.drawer.expandedSpecialGuests.set((prev) => {
				if (prev.has(specialGuest)) {
					prev.delete(specialGuest);
				} else {
					prev.add(specialGuest);
				}
			});
		},
	};
}
