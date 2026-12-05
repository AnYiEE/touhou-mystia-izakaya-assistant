import { memo, useCallback } from 'react';

import { getDlcLabel } from '@/domain/availability/localizedLabels';
import { type FishingCollectibleCatalog } from '@/domain/catalog/items/FishingCollectibleCatalog';
import { getMapLabel } from '@/domain/places/localizedLabels';

import CollectibleCatalog from '@/features/catalog/items/collectibles/client/components/CollectibleCatalog';
import { catalogItemsMessages } from '@/features/catalog/items/shared/messages';
import type { TItemData } from '@/features/catalog/shared/contracts';
import { FishingMapLink } from '@/features/maps/client/components/MapLinks';

import { useI18n } from '@/shared/i18n/useI18n';

interface IProps {
	data: TItemData<FishingCollectibleCatalog>;
}

export default memo<IProps>(function FishingCollectiblesCatalog({ data }) {
	const { t } = useI18n(catalogItemsMessages);
	const renderSummaryDetails = useCallback(
		({ id, map, requiredContentDlc }: IProps['data'][number]) => (
			<>
				<p className="whitespace-nowrap">
					<span className="font-semibold">
						{t('items.source.fishingArea')}
					</span>
					{getMapLabel(map)}
					<FishingMapLink itemId={id} map={map} />
				</p>
				<p className="whitespace-nowrap">
					<span className="font-semibold">
						{t('items.source.requiredContent')}
					</span>
					{getDlcLabel(requiredContentDlc)}
				</p>
			</>
		),
		[t]
	);

	return (
		<CollectibleCatalog
			data={data}
			target="trophy"
			trackingEventId="catalog.fishingCollectibleCard.open"
			summaryDetails={renderSummaryDetails}
		/>
	);
});
