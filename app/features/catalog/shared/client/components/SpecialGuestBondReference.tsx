import { cn } from '@heroui/theme';

import { SpecialGuestCatalog } from '@/domain/catalog/guests/SpecialGuestCatalog';
import type { TSpecialGuestId } from '@/domain/data/guests/special/types';

import { catalogSharedMessages } from '@/features/catalog/shared/client/messages';
import LoginGateProtectedContent from '@/features/loginGate/client/components/LoginGateProtectedContent';

import { useI18n } from '@/shared/i18n/useI18n';

import Sprite from './Sprite';

interface IProps {
	level?: number | undefined;
	size?: number;
	specialGuest: TSpecialGuestId;
	shouldProtectIcon?: boolean;
}

const specialGuestCatalog = SpecialGuestCatalog.getInstance();

export default function SpecialGuestBondReference({
	level,
	shouldProtectIcon = false,
	size = 1.25,
	specialGuest,
}: IProps) {
	const { locale, t } = useI18n(catalogSharedMessages);
	const isEnglish = locale === 'en';

	const specialGuestName = specialGuestCatalog.getDisplayPropsById(
		specialGuest,
		'name'
	);
	const specialGuestIcon = (
		<Sprite
			target="special_guest"
			recordId={specialGuest}
			size={size}
			className={cn('mx-0.5 rounded-full', isEnglish && 'align-middle')}
		/>
	);

	return (
		<>
			<span
				className={cn(
					'mr-1',
					isEnglish ? undefined : 'inline-flex items-center'
				)}
			>
				{t('catalog.guestTag.open')}
				{shouldProtectIcon ? (
					<LoginGateProtectedContent
						as="span"
						className={cn(
							'inline-flex',
							isEnglish && 'align-middle'
						)}
						variant="icon"
					>
						{specialGuestIcon}
					</LoginGateProtectedContent>
				) : (
					specialGuestIcon
				)}
				{specialGuestName}
				{t('catalog.guestTag.close')}
			</span>
			{t('catalog.specialGuestBond')}
			{level !== undefined && (
				<>
					Lv.{level - 1}
					<span className="mx-0.5">➞</span>
					Lv.{level}
				</>
			)}
		</>
	);
}
