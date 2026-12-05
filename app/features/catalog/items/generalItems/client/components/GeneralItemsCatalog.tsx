import { type GeneralItemCatalog } from '@/domain/catalog/items/GeneralItemCatalog';

import CollectibleCatalog from '@/features/catalog/items/collectibles/client/components/CollectibleCatalog';
import { catalogItemsMessages } from '@/features/catalog/items/shared/messages';
import type { TItemData } from '@/features/catalog/shared/contracts';
import { useViewInNewWindow } from '@/features/itemSharing/client/hooks/useViewInNewWindow';
import LoginGateProtectedContent from '@/features/loginGate/client/components/LoginGateProtectedContent';

import { useI18n } from '@/shared/i18n/useI18n';

import GeneralItemSourceDetails from './GeneralItemSourceDetails';

export default function GeneralItemsCatalog({
	data,
}: {
	data: TItemData<GeneralItemCatalog>;
}) {
	const { t } = useI18n(catalogItemsMessages);
	const openWindow = useViewInNewWindow();

	return (
		<CollectibleCatalog
			data={data}
			target="item"
			trackingEventId="catalog.itemCard.open"
		>
			{({ effects, from, id }) => (
				<>
					<GeneralItemSourceDetails
						id={id}
						from={from}
						openWindow={openWindow}
					/>
					{effects.length > 0 && (
						<p>
							<span className="font-semibold">
								{t('items.source.effect')}
							</span>
							<LoginGateProtectedContent as="span">
								{effects.join('；')}
							</LoginGateProtectedContent>
						</p>
					)}
				</>
			)}
		</CollectibleCatalog>
	);
}
