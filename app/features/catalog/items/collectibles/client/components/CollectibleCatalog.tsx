import { memo, useRef } from 'react';

import type { TDlc } from '@/domain/data/shared/types';
import type { TSpriteId, TSpriteTarget } from '@/domain/data/sprites/types';

import { trackEvent } from '@/features/analytics/client/trackEvent';
import type { TClickEventId } from '@/features/analytics/eventIds';
import ItemCard from '@/features/catalog/shared/client/components/ItemCard';
import {
	ItemPopover,
	ItemPopoverContent,
	ItemPopoverTrigger,
} from '@/features/catalog/shared/client/components/ItemPopover';
import ItemPopoverCard from '@/features/catalog/shared/client/components/ItemPopoverCard';
import Sprite from '@/features/catalog/shared/client/components/Sprite';
import { useItemPopoverState } from '@/features/catalog/shared/client/hooks/useItemPopoverState';
import { useOpenedItemPopover } from '@/features/catalog/shared/client/hooks/useOpenedItemPopover';
import { renderContentDlcSections } from '@/features/catalog/shared/client/renderContentDlcSections';
import { ItemPopoverCloseButton } from '@/features/itemSharing/client/components/ItemPopoverCloseButton';
import { ItemShareButton } from '@/features/itemSharing/client/components/ItemShareButton';
import {
	type TShareableItemId,
	type TShareableItemName,
} from '@/features/itemSharing/contracts';

interface ICollectibleItem<TTarget extends TSpriteTarget> {
	description: string;
	dlc: TDlc;
	id: TSpriteId<TTarget> & TShareableItemId;
	name: TShareableItemName;
}

interface IProps<
	TTarget extends TSpriteTarget,
	TItem extends ICollectibleItem<TTarget>,
> {
	cardDescription?: (item: TItem) => ReactNodeWithoutBoolean;
	children?: (item: TItem) => ReactNodeWithoutBoolean;
	data: ReadonlyArray<TItem>;
	descriptionLabel?: string;
	details?: (item: TItem) => ReactNodeWithoutBoolean;
	summaryDetails?: (item: TItem) => ReactNodeWithoutBoolean;
	target: TTarget;
	trackingEventId: TClickEventId;
}

function CollectibleCatalog<
	TTarget extends TSpriteTarget,
	TItem extends ICollectibleItem<TTarget>,
>({
	cardDescription,
	children,
	data,
	descriptionLabel,
	details,
	summaryDetails,
	target,
	trackingEventId,
}: IProps<TTarget, TItem>) {
	const popoverCardRef = useRef<HTMLDivElement | null>(null);
	const { defaultOpenedPopover, getPopoverOpenChangeProps } =
		useOpenedItemPopover(popoverCardRef, data);
	const {
		checkDefaultOpen,
		checkShouldEffect,
		getLoginGateOpenRequest,
		getPopoverKey,
	} = useItemPopoverState(defaultOpenedPopover);

	return renderContentDlcSections(
		data,
		({ dlc }) => dlc,
		(item, dataIndex) => {
			const { description, dlc, id, name } = item;
			return (
				<ItemPopover
					key={getPopoverKey(dataIndex, id)}
					showArrow
					defaultOpen={checkDefaultOpen(id)}
					loginGateOpenRequest={getLoginGateOpenRequest(id)}
					loginGateRecordId={id}
					{...getPopoverOpenChangeProps(id)}
				>
					<ItemPopoverTrigger supportRecordId={id}>
						<ItemCard
							isHoverable={checkShouldEffect(id)}
							isPressable={checkShouldEffect(id)}
							name={name}
							description={cardDescription?.(item)}
							image={
								<Sprite
									target={target}
									recordId={id}
									size={3}
								/>
							}
							onPress={() => {
								trackEvent(
									trackEvent.category.click,
									trackingEventId,
									name
								);
							}}
						/>
					</ItemPopoverTrigger>
					<ItemPopoverContent>
						<ItemPopoverCloseButton />
						<ItemShareButton name={name} recordId={id} />
						<ItemPopoverCard
							target={target}
							id={id}
							name={name}
							description={{ description }}
							{...(descriptionLabel === undefined
								? {}
								: { descriptionLabel })}
							details={details?.(item)}
							summaryDetails={summaryDetails?.(item)}
							dlc={dlc}
							ref={popoverCardRef}
						>
							{children?.(item)}
						</ItemPopoverCard>
					</ItemPopoverContent>
				</ItemPopover>
			);
		}
	);
}

export default memo(CollectibleCatalog) as unknown as typeof CollectibleCatalog;
