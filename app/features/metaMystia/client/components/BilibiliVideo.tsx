'use client';

import { memo } from 'react';

import Link from '@/design/ui/components/link';

import { trackEvent } from '@/features/analytics/client/trackEvent';
import { metaMystiaMessages } from '@/features/metaMystia/client/messages';
import {
	getBilibiliPlayerUrl,
	getBilibiliVideoUrl,
} from '@/features/metaMystia/links';

import { useI18n } from '@/shared/i18n/useI18n';

interface IProps {
	aid: string;
	title: string;
}

export default memo<IProps>(function BilibiliVideo({ aid, title }) {
	const { t } = useI18n(metaMystiaMessages);

	return (
		<figure className="flex h-full flex-col gap-3 rounded-large bg-content1 p-3 shadow-small">
			<iframe
				allowFullScreen
				allow="autoplay; fullscreen"
				loading="lazy"
				sandbox="allow-popups allow-presentation allow-same-origin allow-scripts"
				src={getBilibiliPlayerUrl(aid)}
				title={title}
				className="aspect-video w-full rounded-medium bg-content2"
			/>
			<figcaption className="px-1">
				<Link
					isExternal
					animationUnderline={false}
					href={getBilibiliVideoUrl(aid)}
					title={t('metaMystia.videos.watchOnBilibili', { title })}
					onPress={() => {
						trackEvent(
							trackEvent.category.click,
							'global.link.open',
							`metaMystiaVideo:${aid}`
						);
					}}
					className="rounded-small text-small"
				>
					{title}
				</Link>
			</figcaption>
		</figure>
	);
});
