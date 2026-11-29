import { Fragment } from 'react';

import { CurrencyItemCatalog } from '@/domain/catalog/items/CurrencyItemCatalog';
import type { IClothes } from '@/domain/data/clothes/schema';
import { formatSchedulerLabels } from '@/domain/data/labels/schedulerFacts';
import { getSourceEntries } from '@/domain/data/shared/sourceEntries';
import { getCollaborationLabel } from '@/domain/labels/localizedCollaborationLabels';
import { formatSchedulerTaskLabel } from '@/domain/labels/localizedSchedulerLabels';

import {
	type TCatalogItemsTranslate,
	catalogItemsMessages,
} from '@/features/catalog/items/shared/messages';
import { formatSourceReference } from '@/features/catalog/items/shared/sourceReferenceFormatting';
import Price from '@/features/catalog/shared/client/components/Price';
import SpecialGuestBondReference from '@/features/catalog/shared/client/components/SpecialGuestBondReference';
import Sprite from '@/features/catalog/shared/client/components/Sprite';
import {
	type TItemRoutePath,
	type TShareableItemId,
	type TShareableItemName,
} from '@/features/itemSharing/contracts';
import LoginGateProtectedContent from '@/features/loginGate/client/components/LoginGateProtectedContent';
import LoginGateTooltip from '@/features/loginGate/client/components/LoginGateTooltip';
import {
	CollaborationMapLink,
	MerchantMapLink,
	TaskMapLinks,
} from '@/features/maps/client/components/MapLinks';

import { type TLocale } from '@/shared/i18n/locale';
import { useI18n } from '@/shared/i18n/useI18n';
import { checkObjectOrStringEmpty } from '@/shared/utilities/collections/check';

interface IProps {
	id: number;
	from: IClothes['from'];
	openWindow: (
		path: TItemRoutePath,
		recordId: TShareableItemId,
		name: TShareableItemName
	) => void;
}

type TClothesSource = ReturnType<
	typeof getSourceEntries<IClothes['from']>
>[number];

function renderClothesSource(
	item: TClothesSource,
	openWindow: IProps['openWindow'],
	locale: TLocale,
	t: TCatalogItemsTranslate
) {
	if ('self' in item) {
		return t('items.source.initialOwned');
	}

	if ('bond' in item) {
		const { level, specialGuest } = item.bond;
		return (
			<SpecialGuestBondReference
				level={level}
				shouldProtectIcon
				specialGuest={specialGuest}
			/>
		);
	}

	if ('buy' in item) {
		const { amount, currencyItem } = item.buy.price.currencyItem;
		const currencyItemName =
			CurrencyItemCatalog.getInstance().getDisplayPropsById(
				currencyItem,
				'name'
			);
		return (
			<>
				{formatSourceReference(item.buy.merchant, locale)}
				{t('items.source.parenthesisOpen')}
				<span className="inline-flex items-center">
					<Price showSymbol={false}>{amount}×</Price>
					<LoginGateProtectedContent
						as="span"
						className="inline-flex"
						variant="icon"
					>
						<LoginGateTooltip
							showArrow
							content={t('items.source.actionCurrency', {
								label: currencyItemName,
							})}
							offset={1}
							size="sm"
						>
							<Sprite
								target="currency_item"
								recordId={currencyItem}
								size={1.25}
								onPress={() => {
									openWindow(
										'currencies',
										currencyItem,
										currencyItemName
									);
								}}
								aria-label={t('items.source.actionCurrency', {
									label: currencyItemName,
								})}
								role="button"
							/>
						</LoginGateTooltip>
					</LoginGateProtectedContent>
				</span>
				{t('items.source.parenthesisClose')}
			</>
		);
	}

	if ('collaboration' in item) {
		return t('items.source.collaborationTerminal', {
			label: getCollaborationLabel(item.collaboration.collaborationLabel),
		});
	}

	if ('eventReward' in item) {
		return t('items.source.autoObtainedOnEvent', {
			event: formatSchedulerLabels(item.eventReward.eventLabel),
		});
	}

	if ('holdingRequirement' in item) {
		const { amount, currencyItem } = item.holdingRequirement;
		const currencyItemName =
			CurrencyItemCatalog.getInstance().getDisplayPropsById(
				currencyItem,
				'name'
			);
		return t('items.source.autoObtainedHolding', {
			amount,
			currency: currencyItemName,
		});
	}

	return t('items.source.task', {
		label: formatSchedulerTaskLabel(
			formatSchedulerLabels(item.taskReward.task)
		),
	});
}

export default function ClothesSourceDetails({ from, id, openWindow }: IProps) {
	const { locale, t } = useI18n(catalogItemsMessages);

	if (checkObjectOrStringEmpty(from)) {
		return null;
	}

	const sourceContent = getSourceEntries<IClothes['from']>(from).map(
		(item, fromIndex) => (
			<Fragment key={fromIndex}>
				{fromIndex > 0 && t('items.source.listSeparator')}
				{renderClothesSource(item, openWindow, locale, t)}
				{'buy' in item && (
					<MerchantMapLink
						itemId={id}
						reference={item.buy.merchant}
					/>
				)}
				{'collaboration' in item && (
					<CollaborationMapLink itemId={id} />
				)}
				{'taskReward' in item && (
					<TaskMapLinks itemId={id} task={item.taskReward.task} />
				)}
			</Fragment>
		)
	);

	return (
		<p className="text-cjk-flow">
			<span className="font-semibold">{t('items.source.from')}</span>
			<LoginGateProtectedContent as="span">
				{sourceContent}
			</LoginGateProtectedContent>
		</p>
	);
}
