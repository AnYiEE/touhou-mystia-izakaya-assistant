'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useMemo } from 'react';

import { openAccountModal } from '@/features/account/client/overlayCommands';
import { usePathname } from '@/features/appShell/client/navigation/usePathname';
import { selectCatalogGuest } from '@/features/catalog/globalSearch/client/navigationCommands';
import {
	trackSupportGuestInfo,
	trackSupportSearchDetail,
} from '@/features/donations/client/state/supportNudgeStore';
import type {
	IGlobalSearchFilterAction,
	IGlobalSearchIndexItem,
	IGlobalSearchMatchedField,
} from '@/features/globalSearch/contracts';
import {
	GLOBAL_SEARCH_SECTION_PATH_MAP,
	getGlobalSearchSectionPath,
} from '@/features/globalSearch/core/constants';
import {
	getGlobalSearchGuestInfoKind,
	getGlobalSearchItemNavigationHref,
	getGlobalSearchItemNavigationUrl,
	getGlobalSearchItemShareUrl,
} from '@/features/globalSearch/itemNavigation';
import { itemSharingMessages } from '@/features/itemSharing/client/messages';
import {
	openItemInNewTab,
	shareItem,
} from '@/features/itemSharing/client/shareCommands';
import { handoffOverlay } from '@/features/overlays/client';
import { openPreferenceTarget } from '@/features/preferences/client/globalSearch/openPreferenceTarget';
import {
	closeSpecialGuestPlansDrawer,
	openSpecialGuestPlansDrawer,
} from '@/features/specialGuestPlans/client/drawerCommands';

import { useI18n } from '@/shared/i18n/useI18n';
import { siteMessages } from '@/shared/site/messages';

import { closeGlobalSearch, setGlobalSearchTransientTarget } from './commands';
import { setSpecialGuestTutorialAllowedPathname } from './specialGuestTutorialHandoff';

export function useGlobalSearchNavigationActions() {
	const { t } = useI18n(itemSharingMessages);
	const { t: tSite } = useI18n(siteMessages);
	const { pathname } = usePathname();
	const router = useRouter();

	const openItem = useCallback(
		(item: IGlobalSearchIndexItem, match?: IGlobalSearchMatchedField) => {
			if (item.section === 'preferences') {
				const action = item.navigationAction;
				if (action?.type === 'open-account') {
					handoffOverlay({
						fromId: 'global.search',
						onCloseSource: closeGlobalSearch,
						onOpenTarget: openAccountModal,
						toId: 'account.main',
					});
				}
				if (action?.type === 'open-preference') {
					handoffOverlay({
						fromId: 'global.search',
						onCloseSource: closeGlobalSearch,
						onOpenTarget: () => {
							openPreferenceTarget(action.targetKey);
						},
						toId: 'preferences',
					});
				}
				if (action?.type === 'open-special-guest-plans') {
					const sourcePathname = location.pathname;
					handoffOverlay({
						fromId: 'global.search',
						isValid: () => location.pathname === sourcePathname,
						onCloseSource: closeGlobalSearch,
						onOpenTarget: () => {
							if (
								pathname !==
								GLOBAL_SEARCH_SECTION_PATH_MAP['special-guests']
							) {
								router.push(
									GLOBAL_SEARCH_SECTION_PATH_MAP[
										'special-guests'
									]
								);
							}
							openSpecialGuestPlansDrawer();
						},
						toId: 'special-guest.plan-drawer',
					});
				}
				return;
			}

			closeGlobalSearch();
			if (
				item.section === 'normal-guests' ||
				item.section === 'special-guests'
			) {
				if (item.recordId === undefined) {
					throw new Error(
						'Catalog search guest record ID is missing.'
					);
				}
				selectCatalogGuest(item.section, item.recordId);
				if (item.section === 'special-guests') {
					closeSpecialGuestPlansDrawer();
					setSpecialGuestTutorialAllowedPathname(item.href);
				}
				router.push(getGlobalSearchItemNavigationHref(item, match));
				const guestInfoKind = getGlobalSearchGuestInfoKind(item, match);
				if (guestInfoKind !== null) {
					trackSupportGuestInfo(guestInfoKind, item.recordId);
				}
				return;
			}
			if (item.recordId === undefined) {
				throw new Error('Catalog search item record ID is missing.');
			}

			setGlobalSearchTransientTarget({
				recordId: item.recordId,
				section: item.section,
			});
			const targetPathname = getGlobalSearchSectionPath(item.section);
			if (pathname !== targetPathname) {
				router.push(targetPathname, { scroll: false });
			}
			trackSupportSearchDetail(item.section, item.recordId);
		},
		[pathname, router]
	);

	const applyFilter = useCallback(
		(filterAction: IGlobalSearchFilterAction) => {
			filterAction.run();
			const targetPathname =
				GLOBAL_SEARCH_SECTION_PATH_MAP[filterAction.targetSection];
			if (pathname !== targetPathname) {
				router.push(targetPathname, { scroll: false });
			}
			closeGlobalSearch();
		},
		[pathname, router]
	);

	const shareSearchItem = useCallback(
		(item: IGlobalSearchIndexItem) => {
			shareItem(
				t('itemSharing.shareText', {
					name: item.name,
					site: tSite('site.name'),
				}),
				getGlobalSearchItemShareUrl(item)
			);
		},
		[t, tSite]
	);

	const openSearchItemInNewTab = useCallback(
		(item: IGlobalSearchIndexItem, match?: IGlobalSearchMatchedField) => {
			const guestInfoKind = getGlobalSearchGuestInfoKind(item, match);
			const didOpen = openItemInNewTab(
				getGlobalSearchItemNavigationUrl(item, match)
			);
			if (
				didOpen &&
				item.recordId !== undefined &&
				item.section !== 'preferences'
			) {
				if (guestInfoKind !== null) {
					trackSupportGuestInfo(guestInfoKind, item.recordId);
				} else if (
					item.section !== 'normal-guests' &&
					item.section !== 'special-guests'
				) {
					trackSupportSearchDetail(item.section, item.recordId);
				}
			}
		},
		[]
	);

	return useMemo(
		() => ({
			applyFilter,
			openItem,
			openSearchItemInNewTab,
			shareSearchItem,
		}),
		[applyFilter, openItem, openSearchItemInNewTab, shareSearchItem]
	);
}
