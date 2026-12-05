import { memo, useMemo, useRef } from 'react';

import { type IngredientCatalog as IngredientCatalogModel } from '@/domain/catalog/food/IngredientCatalog';
import { getIngredientTypeLabel } from '@/domain/catalog/localizedCategoryLabels';

import { trackEvent } from '@/features/analytics/client/trackEvent';
import { ingredientsStore } from '@/features/catalog/items/ingredients/client/state/store';
import { INGREDIENT_TAG_STYLE } from '@/features/catalog/presentation/tagStyles';
import ItemCard from '@/features/catalog/shared/client/components/ItemCard';
import {
	ItemPopover,
	ItemPopoverContent,
	ItemPopoverTrigger,
} from '@/features/catalog/shared/client/components/ItemPopover';
import ItemPopoverCard from '@/features/catalog/shared/client/components/ItemPopoverCard';
import Price from '@/features/catalog/shared/client/components/Price';
import Sprite from '@/features/catalog/shared/client/components/Sprite';
import { useItemPopoverState } from '@/features/catalog/shared/client/hooks/useItemPopoverState';
import { useOpenedItemPopover } from '@/features/catalog/shared/client/hooks/useOpenedItemPopover';
import { getFoodTagLabel } from '@/features/catalog/shared/client/localization/tagLabels';
import { renderContentDlcSections } from '@/features/catalog/shared/client/renderContentDlcSections';
import type { TItemData } from '@/features/catalog/shared/contracts';
import { ItemPopoverCloseButton } from '@/features/itemSharing/client/components/ItemPopoverCloseButton';
import { ItemShareButton } from '@/features/itemSharing/client/components/ItemShareButton';
import { useViewInNewWindow } from '@/features/itemSharing/client/hooks/useViewInNewWindow';

import { numberSort } from '@/shared/utilities/sort/numberSort';

import IngredientRelatedFoods from './IngredientRelatedFoods';
import IngredientSourceDetails from './IngredientSourceDetails';

interface IProps {
	data: TItemData<IngredientCatalogModel>;
}

export default memo<IProps>(function IngredientCatalog({ data }) {
	const popoverCardRef = useRef<HTMLDivElement | null>(null);
	const { defaultOpenedPopover, getPopoverOpenChangeProps } =
		useOpenedItemPopover(popoverCardRef, data);
	const {
		checkDefaultOpen,
		checkShouldEffect,
		getLoginGateOpenRequest,
		getPopoverKey,
	} = useItemPopoverState(defaultOpenedPopover);
	const openWindow = useViewInNewWindow();

	const hiddenDlcs = ingredientsStore.shared.hiddenItems.dlcs.use();
	const presentationData = useMemo(
		() =>
			data.map((item) => ({
				description: {
					description: item.description,
					level: item.level,
					price: item.price,
					type: getIngredientTypeLabel(item.type),
				},
				item,
				tags: {
					positive: item.tags
						.toSorted(numberSort)
						.map((tag) => getFoodTagLabel(tag)),
				},
			})),
		[data]
	);

	return renderContentDlcSections(
		presentationData,
		({ item }) => item.dlc,
		(
			{ description, item: { dlc, from, id, name, price }, tags },
			dataIndex
		) => (
			<ItemPopover
				key={getPopoverKey(dataIndex, id)}
				showArrow
				/** @todo Add it back after {@link https://github.com/heroui-inc/heroui/issues/3736} is fixed. */
				// backdrop={isHighAppearance ? 'blur' : 'opaque'}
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
						description={<Price>{price}</Price>}
						image={
							<Sprite
								target="ingredient"
								recordId={id}
								size={3}
							/>
						}
						onPress={() => {
							trackEvent(
								trackEvent.category.click,
								'catalog.ingredientCard.open',
								`catalog:${name}`
							);
						}}
					/>
				</ItemPopoverTrigger>
				<ItemPopoverContent>
					<ItemPopoverCloseButton />
					<ItemShareButton name={name} recordId={id} />
					<ItemPopoverCard
						target="ingredient"
						id={id}
						name={name}
						description={description}
						dlc={dlc}
						tags={tags}
						tagColors={INGREDIENT_TAG_STYLE}
						ref={popoverCardRef}
					>
						<IngredientRelatedFoods
							hiddenDlcs={hiddenDlcs}
							ingredient={id}
							openWindow={openWindow}
						/>
						<IngredientSourceDetails from={from} id={id} />
					</ItemPopoverCard>
				</ItemPopoverContent>
			</ItemPopover>
		)
	);
});
