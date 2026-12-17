import { cn } from '@heroui/theme';
import { memo, useCallback } from 'react';

import Heading from '@/design/ui/components/heading';
import { useSystemReducedMotion } from '@/design/ui/hooks/useReducedMotion';

import { trackEvent } from '@/features/analytics/client/trackEvent';
import { preferencesMessages } from '@/features/preferences/client/messages';
import { globalStore } from '@/features/preferences/client/state/globalPersistenceStore';
import type { TPreferenceTargetKey } from '@/features/preferences/contracts';

import { isChineseLocale } from '@/shared/i18n/locale';
import { useI18n } from '@/shared/i18n/useI18n';

import SwitchItem from './PreferenceSwitchItem';
import {
	getPreferenceTargetClassName,
	getPreferenceTargetDataProps,
} from './preferenceTarget';

interface IProps {
	highlightedPreferenceKey: null | TPreferenceTargetKey;
}

export default memo<IProps>(function AppearancePreferencesSection({
	highlightedPreferenceKey,
}) {
	const isHighAppearance = globalStore.persistence.highAppearance.use();
	const isAnimationEnabled = globalStore.persistence.isAnimationEnabled.use();
	const isSystemReducedMotion = useSystemReducedMotion();
	const { locale, t } = useI18n(preferencesMessages);
	const animationLabel = t('preferences.appearance.animation');
	const animationSystemNote = isSystemReducedMotion
		? t('preferences.appearance.animation.systemNote')
		: '';
	const isChinese = isChineseLocale(locale);
	const isJapanese = locale === 'ja';

	const isShowTachie = globalStore.persistence.tachie.use();

	const handleAnimationChange = useCallback((value: boolean) => {
		trackEvent(
			trackEvent.category.click,
			'preferences.toggleAnimation',
			value ? 'enabled' : 'disabled'
		);
		globalStore.persistence.isAnimationEnabled.set(value);
	}, []);

	const handleIsHighAppearanceChange = useCallback((value: boolean) => {
		trackEvent(
			trackEvent.category.click,
			'preferences.toggleHighAppearance',
			value ? 'enabled' : 'disabled'
		);
		globalStore.persistence.highAppearance.set(value);
	}, []);

	return (
		<>
			<Heading as="h3">{t('preferences.section.appearance')}</Heading>
			<div className="space-y-2">
				<div
					{...getPreferenceTargetDataProps(
						'appearance-high-appearance'
					)}
					className={getPreferenceTargetClassName(
						'appearance-high-appearance',
						highlightedPreferenceKey
					)}
				>
					<SwitchItem
						isSelected={isHighAppearance}
						onValueChange={handleIsHighAppearanceChange}
						aria-label={t(
							isHighAppearance
								? 'preferences.appearance.highAppearance.disableAria'
								: 'preferences.appearance.highAppearance.enableAria'
						)}
					>
						<span
							className={cn(
								'flex items-center',
								isChinese
									? 'w-min flex-wrap break-keep md:flex-nowrap'
									: isJapanese
										? 'min-w-0 flex-wrap gap-x-1 md:w-min md:break-keep'
										: 'min-w-0 flex-wrap gap-x-1'
							)}
						>
							<span>
								{t('preferences.appearance.highAppearance')}
							</span>
							<span className="text-tiny text-foreground-500">
								{t(
									'preferences.appearance.highAppearance.notePerf'
								)}
							</span>
						</span>
					</SwitchItem>
				</div>
				<div
					{...getPreferenceTargetDataProps('appearance-animation')}
					className={getPreferenceTargetClassName(
						'appearance-animation',
						highlightedPreferenceKey
					)}
				>
					<SwitchItem
						aria-label={`${animationLabel}${animationSystemNote}`}
						isDisabled={isSystemReducedMotion}
						isSelected={
							isAnimationEnabled && !isSystemReducedMotion
						}
						onValueChange={handleAnimationChange}
					>
						{animationLabel}
						<span className="text-tiny text-foreground-500">
							{t('preferences.appearance.animation.description')}
							{isSystemReducedMotion && (
								<>
									<br />
									{animationSystemNote}
								</>
							)}
						</span>
					</SwitchItem>
				</div>
				<div
					{...getPreferenceTargetDataProps('appearance-tachie')}
					className={getPreferenceTargetClassName(
						'appearance-tachie',
						highlightedPreferenceKey
					)}
				>
					<SwitchItem
						isSelected={isShowTachie}
						onValueChange={(value) => {
							trackEvent(
								trackEvent.category.click,
								'preferences.toggleTachie',
								value ? 'enabled' : 'disabled'
							);
							globalStore.persistence.tachie.set(value);
						}}
						aria-label={t(
							isShowTachie
								? 'preferences.appearance.tachie.hideAria'
								: 'preferences.appearance.tachie.showAria'
						)}
					>
						{t('preferences.appearance.tachie')}
						<span className="text-tiny text-foreground-500">
							{t('preferences.appearance.tachie.note')}
						</span>
					</SwitchItem>
				</div>
			</div>
		</>
	);
});
