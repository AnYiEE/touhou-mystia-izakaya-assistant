import { cn } from '@heroui/theme';
import { Fragment, memo, useMemo, useRef } from 'react';

import { SpecialGuestCatalog } from '@/domain/catalog/guests/SpecialGuestCatalog';
import { type DecorationCatalog as DecorationCatalogModel } from '@/domain/catalog/items/DecorationCatalog';
import { getDecorationSources } from '@/domain/data/decorations/sources';
import {
	SCHEDULER_FACTS,
	formatSchedulerLabels,
} from '@/domain/data/labels/schedulerFacts';
import { getCollaborationLabel } from '@/domain/labels/localizedCollaborationLabels';
import { translateFactText } from '@/domain/labels/localizedSchedulerLabels';
import { getMapLabel } from '@/domain/places/localizedLabels';

import { trackEvent } from '@/features/analytics/client/trackEvent';
import { catalogItemsMessages } from '@/features/catalog/items/shared/messages';
import ItemCard from '@/features/catalog/shared/client/components/ItemCard';
import {
	ItemPopover,
	ItemPopoverContent,
	ItemPopoverTrigger,
} from '@/features/catalog/shared/client/components/ItemPopover';
import ItemPopoverCard from '@/features/catalog/shared/client/components/ItemPopoverCard';
import SpecialGuestBondReference from '@/features/catalog/shared/client/components/SpecialGuestBondReference';
import Sprite from '@/features/catalog/shared/client/components/Sprite';
import { useItemPopoverState } from '@/features/catalog/shared/client/hooks/useItemPopoverState';
import { useOpenedItemPopover } from '@/features/catalog/shared/client/hooks/useOpenedItemPopover';
import { renderContentDlcSections } from '@/features/catalog/shared/client/renderContentDlcSections';
import type { TItemData } from '@/features/catalog/shared/contracts';
import { ItemPopoverCloseButton } from '@/features/itemSharing/client/components/ItemPopoverCloseButton';
import { ItemShareButton } from '@/features/itemSharing/client/components/ItemShareButton';
import LoginGateProtectedContent from '@/features/loginGate/client/components/LoginGateProtectedContent';
import {
	CollaborationMapLink,
	DecorationMapLink,
	TaskMapLinks,
} from '@/features/maps/client/components/MapLinks';

import { useI18n } from '@/shared/i18n/useI18n';

interface IProps {
	data: TItemData<DecorationCatalogModel>;
}

const specialGuestCatalog = SpecialGuestCatalog.getInstance();

type TDecorationSource = ReturnType<typeof getDecorationSources>[number];

function DecorationSource({ from }: { from: TDecorationSource }) {
	const { t } = useI18n(catalogItemsMessages);

	if ('bond' in from) {
		const { level, specialGuest } = from.bond;
		const taskFact =
			'task' in from
				? SCHEDULER_FACTS[from.task.startEventLabel]
				: undefined;

		return (
			<>
				<SpecialGuestBondReference
					level={level}
					shouldProtectIcon
					specialGuest={specialGuest}
				/>
				{'task' in from && (
					<>
						{t('items.source.bondTaskSuffix', {
							guest: translateFactText(
								taskFact?.dialogueGuestLabel ?? ''
							),
							location: translateFactText(
								taskFact?.locationLabel ?? ''
							),
							map: getMapLabel(from.task.map),
							task: formatSchedulerLabels(from.task.missionLabel),
						})}
					</>
				)}
			</>
		);
	}

	if ('collaboration' in from) {
		return t('items.source.collaborationTerminal', {
			label: getCollaborationLabel(from.collaboration.collaborationLabel),
		});
	}

	const { maps, specialGuest, story } = from.completion;
	const specialGuestName = specialGuestCatalog.getDisplayPropsById(
		specialGuest,
		'name'
	);

	return t('items.source.bondCompletion', {
		condition: story.conditionLabel,
		dlc: story.dlc,
		guest: specialGuestName,
		map1: getMapLabel(maps[0]),
		map2: getMapLabel(maps[1]),
	});
}

export default memo<IProps>(function DecorationCatalog({ data }) {
	const { t } = useI18n(catalogItemsMessages);
	const popoverCardRef = useRef<HTMLDivElement | null>(null);
	const { defaultOpenedPopover, getPopoverOpenChangeProps } =
		useOpenedItemPopover(popoverCardRef, data);
	const {
		checkDefaultOpen,
		checkShouldEffect,
		getLoginGateOpenRequest,
		getPopoverKey,
	} = useItemPopoverState(defaultOpenedPopover);
	const presentationData = useMemo(
		() =>
			data.map((record) => ({
				...record,
				presentationDescription: { description: record.description },
			})),
		[data]
	);

	return renderContentDlcSections(
		presentationData,
		({ dlc }) => dlc,
		({ dlc, effect, from, id, name, presentationDescription }, index) => (
			<ItemPopover
				key={getPopoverKey(index, id)}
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
						image={
							<Sprite
								target="decoration"
								recordId={id}
								size={3}
								className={cn({
									'-translate-x-px': id === 34,
									'translate-x-px': id === 5014,
								})}
							/>
						}
						onPress={() => {
							trackEvent(
								trackEvent.category.click,
								'catalog.ornamentCard.open',
								name
							);
						}}
					/>
				</ItemPopoverTrigger>
				<ItemPopoverContent>
					<ItemPopoverCloseButton />
					<ItemShareButton name={name} recordId={id} />
					<ItemPopoverCard
						target="decoration"
						id={id}
						name={name}
						description={presentationDescription}
						dlc={dlc}
						ref={popoverCardRef}
					>
						<p className="text-cjk-flow">
							<span className="font-semibold">
								{t('items.source.from')}
							</span>
							<LoginGateProtectedContent as="span">
								{getDecorationSources(from).map(
									(source, sourceIndex) => (
										<Fragment key={sourceIndex}>
											{sourceIndex > 0 &&
												t('items.source.listSeparator')}
											<DecorationSource from={source} />
											{'collaboration' in source && (
												<CollaborationMapLink
													itemId={id}
												/>
											)}
											{'completion' in source && (
												<DecorationMapLink
													itemId={id}
												/>
											)}
											{'task' in source && (
												<TaskMapLinks
													itemId={id}
													task={
														source.task
															.startEventLabel
													}
												/>
											)}
										</Fragment>
									)
								)}
							</LoginGateProtectedContent>
						</p>
						<p className="text-cjk-flow">
							<span className="font-semibold">
								{t('items.source.effect')}
							</span>
							<LoginGateProtectedContent as="span">
								{effect}
							</LoginGateProtectedContent>
						</p>
					</ItemPopoverCard>
				</ItemPopoverContent>
			</ItemPopover>
		)
	);
});
