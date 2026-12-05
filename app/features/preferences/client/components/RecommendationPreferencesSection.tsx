import { Select, SelectItem } from '@heroui/select';
import { type Selection } from '@heroui/table';
import { cn } from '@heroui/theme';
import { memo, useCallback, useMemo } from 'react';

import { useDesignPreferences } from '@/design/preferences/DesignPreferencesContext';
import Heading from '@/design/ui/components/heading';
import { useMotionProps } from '@/design/ui/hooks/useMotionProps';

import { GUEST_RATING_KEY } from '@/domain/evaluation/labels';
import { getEvaluationLabelByKey } from '@/domain/evaluation/localizedLabels';
import { getRecommendationSortProfileLabel } from '@/domain/recommendations/localizedLabels';

import { trackEvent } from '@/features/analytics/client/trackEvent';
import { useCatalogLocalizationRevision } from '@/features/catalog/shared/client/localization/catalogLocalizationRevision';
import { preferencesMessages } from '@/features/preferences/client/messages';
import { globalStore } from '@/features/preferences/client/state/globalPersistenceStore';
import type { TPreferenceTargetKey } from '@/features/preferences/contracts';
import {
	markSuggestedMealUserRequest,
	suggestedMealsUiStore,
} from '@/features/recommendations/client/state/suggestedMealsUiStore';

import { isChineseLocale } from '@/shared/i18n/locale';
import { useI18n } from '@/shared/i18n/useI18n';

import SwitchItem from './PreferenceSwitchItem';
import {
	getPreferenceTargetClassName,
	getPreferenceTargetDataProps,
} from './preferenceTarget';

interface IProps {
	highlightedPreferenceKey: null | TPreferenceTargetKey;
	isReducedMotion: boolean;
}

export default memo<IProps>(function RecommendationPreferencesSection({
	highlightedPreferenceKey,
	isReducedMotion,
}) {
	const catalogLocalizationRevision = useCatalogLocalizationRevision();
	const { isHighAppearance } = useDesignPreferences();
	const { locale, t } = useI18n(preferencesMessages);
	const selectMotionProps = useMotionProps('select');

	const isSuggestEnabled = globalStore.persistence.suggestMeals.enabled.use();
	const suggestMaxExtraIngredients =
		globalStore.maxSuggestMealExtraIngredients.use();
	const suggestMaxRating = globalStore.maxSuggestMealRating.use();
	const suggestMaxResults = globalStore.maxSuggestMealResults.use();
	const suggestSortProfile = globalStore.suggestMealSortProfile.use();
	const selectableMaxExtraIngredients =
		globalStore.shared.suggestMeals.selectableMaxExtraIngredients.get();
	const selectableMaxRatings =
		globalStore.shared.suggestMeals.selectableMaxRatings.get();
	const suggestSelectableMaxResults =
		globalStore.shared.suggestMeals.selectableMaxResults.get();
	const suggestSelectableSortProfiles =
		globalStore.shared.suggestMeals.selectableSortProfiles.get();

	const isChinese = isChineseLocale(locale);
	const isEnglish = locale === 'en';
	const isJapanese = locale === 'ja';

	const setUserSelection = useCallback(
		(
			selection: Selection,
			currentSelection: ReadonlySet<unknown>,
			setSelection: (selection: Selection) => void,
			shouldMark = true
		) => {
			if (selection === 'all') {
				return;
			}
			const nextKeys = new Set([...selection].map(String));
			const isChanged =
				nextKeys.size !== currentSelection.size ||
				[...currentSelection].some(
					(value) => !nextKeys.has(String(value))
				);
			if (isChanged) {
				if (shouldMark) {
					markSuggestedMealUserRequest();
				}
				setSelection(selection);
			}
		},
		[]
	);

	const popoverProps = useMemo(
		() => ({ motionProps: selectMotionProps }),
		[selectMotionProps]
	);

	const selectClassNames = useMemo(
		() => ({
			listboxWrapper: cn(
				'[&_li]:transition-background motion-reduce:[&_li]:transition-none',
				{
					'focus:[&_li]:!bg-default/40 data-[focus=true]:[&_li]:!bg-default/40 data-[hover=true]:[&_li]:!bg-default/40':
						isHighAppearance,
				}
			),
			popoverContent: cn({
				'bg-content1/70 backdrop-blur-lg': isHighAppearance,
			}),
			trigger: cn('transition-background motion-reduce:transition-none', {
				'bg-default/40 backdrop-blur data-[hover=true]:bg-default-400/40':
					isHighAppearance,
				'bg-default-200 data-[hover=true]:bg-default':
					!isHighAppearance,
			}),
		}),
		[isHighAppearance]
	);

	const narrowSelectClassNames = useMemo(
		() => ({ base: 'w-20', ...selectClassNames }),
		[selectClassNames]
	);

	const capSelectClassNames = useMemo(
		() => ({
			base: isChinese ? 'w-20' : isEnglish ? 'w-32' : 'w-28',
			...selectClassNames,
		}),
		[isChinese, isEnglish, selectClassNames]
	);

	const ratingSelectClassNames = useMemo(
		() => ({ base: isEnglish ? 'w-40' : 'w-28', ...selectClassNames }),
		[isEnglish, selectClassNames]
	);

	const sortProfileSelectClassNames = useMemo(
		() => ({
			base: isChinese
				? 'w-28'
				: isEnglish
					? 'w-40'
					: isJapanese
						? 'w-36'
						: 'w-32',
			...selectClassNames,
		}),
		[isChinese, isEnglish, isJapanese, selectClassNames]
	);

	return (
		<>
			<Heading as="h3">{t('preferences.section.recommendation')}</Heading>
			<div
				{...getPreferenceTargetDataProps('special-guest-suggest-meals')}
				className={cn(
					'space-y-2.5',
					getPreferenceTargetClassName(
						'special-guest-suggest-meals',
						highlightedPreferenceKey
					)
				)}
			>
				<SwitchItem
					isSelected={isSuggestEnabled}
					onValueChange={(enabled) => {
						if (enabled !== isSuggestEnabled) {
							trackEvent(
								trackEvent.category.click,
								'preferences.toggleRecommendation',
								enabled ? 'enabled' : 'disabled'
							);
							markSuggestedMealUserRequest();
							globalStore.persistence.suggestMeals.enabled.set(
								enabled
							);
						}
					}}
					aria-label={t(
						isSuggestEnabled
							? 'preferences.recommendation.card.disableAria'
							: 'preferences.recommendation.card.enableAria'
					)}
				>
					{t('preferences.recommendation.card')}
				</SwitchItem>
				<p className="text-small text-foreground-500">
					{t('preferences.recommendation.note')}
				</p>
				<div className="flex items-center gap-2">
					<span className="whitespace-nowrap font-medium">
						{t('preferences.recommendation.sortProfile')}
					</span>
					<Select
						key={catalogLocalizationRevision}
						disallowEmptySelection
						disableAnimation={isReducedMotion}
						isVirtualized={false}
						items={suggestSelectableSortProfiles}
						selectedKeys={suggestSortProfile}
						selectionMode="single"
						size="sm"
						variant="flat"
						onSelectionChange={(selection) => {
							trackEvent(
								trackEvent.category.click,
								'preferences.changeRecommendationSortProfile',
								`preferences:${selection === 'all' ? 'all' : [...selection].map(String).sort().join(',') || 'none'}`
							);
							setUserSelection(
								selection,
								suggestSortProfile,
								globalStore.suggestMealSortProfile.set,
								suggestedMealsUiStore.sortProfileOverride.get() ===
									null
							);
						}}
						aria-label={t(
							'preferences.recommendation.sortProfile.aria'
						)}
						title={t('preferences.recommendation.sortProfile.aria')}
						popoverProps={popoverProps}
						classNames={sortProfileSelectClassNames}
					>
						{({ value }) => {
							const label =
								getRecommendationSortProfileLabel(value);
							return (
								<SelectItem key={value} textValue={label}>
									{label}
								</SelectItem>
							);
						}}
					</Select>
				</div>
				<div className="flex items-center gap-2">
					<span className="whitespace-nowrap font-medium">
						{t('preferences.recommendation.maxResults')}
					</span>
					<Select
						disallowEmptySelection
						disableAnimation={isReducedMotion}
						isVirtualized={false}
						items={suggestSelectableMaxResults}
						selectedKeys={suggestMaxResults}
						size="sm"
						variant="flat"
						onSelectionChange={(selection) => {
							trackEvent(
								trackEvent.category.click,
								'preferences.changeRecommendationMaxResults',
								`preferences:${selection === 'all' ? 'all' : [...selection].map(String).sort().join(',') || 'none'}`
							);
							setUserSelection(
								selection,
								suggestMaxResults,
								globalStore.maxSuggestMealResults.set
							);
						}}
						aria-label={t(
							'preferences.recommendation.maxResults.aria'
						)}
						title={t('preferences.recommendation.maxResults.aria')}
						popoverProps={popoverProps}
						classNames={narrowSelectClassNames}
					>
						{({ value }) => (
							<SelectItem
								key={value.toString()}
								textValue={value.toString()}
							>
								{value}
							</SelectItem>
						)}
					</Select>
				</div>
				<div className="flex items-center gap-2">
					<span className="whitespace-nowrap font-medium">
						{t('preferences.recommendation.maxRating')}
					</span>
					<Select
						key={catalogLocalizationRevision}
						disallowEmptySelection
						disableAnimation={isReducedMotion}
						isVirtualized={false}
						items={selectableMaxRatings}
						selectedKeys={suggestMaxRating}
						size="sm"
						variant="flat"
						onSelectionChange={(selection) => {
							trackEvent(
								trackEvent.category.click,
								'preferences.changeRecommendationMaxRating',
								`preferences:${selection === 'all' ? 'all' : [...selection].map(String).sort().join(',') || 'none'}`
							);
							setUserSelection(
								selection,
								suggestMaxRating,
								globalStore.maxSuggestMealRating.set
							);
						}}
						aria-label={t(
							'preferences.recommendation.maxRating.aria'
						)}
						title={t('preferences.recommendation.maxRating.aria')}
						popoverProps={popoverProps}
						classNames={ratingSelectClassNames}
					>
						{({ label, value }) => {
							const ratingKey = GUEST_RATING_KEY[value];
							const itemLabel =
								ratingKey === undefined
									? label
									: getEvaluationLabelByKey(ratingKey);
							return (
								<SelectItem
									key={value.toString()}
									textValue={itemLabel}
								>
									{itemLabel}
								</SelectItem>
							);
						}}
					</Select>
				</div>
				<div className="flex items-center gap-2">
					<span className="whitespace-nowrap font-medium">
						{t('preferences.recommendation.maxExtraIngredients')}
					</span>
					<Select
						key={catalogLocalizationRevision}
						disableAnimation={isReducedMotion}
						isVirtualized={false}
						items={selectableMaxExtraIngredients}
						selectedKeys={suggestMaxExtraIngredients}
						size="sm"
						variant="flat"
						onSelectionChange={(selection) => {
							trackEvent(
								trackEvent.category.click,
								'preferences.changeRecommendationMaxExtraIngredients',
								`preferences:${selection === 'all' ? 'all' : [...selection].map(String).sort().join(',') || 'none'}`
							);
							setUserSelection(
								selection,
								suggestMaxExtraIngredients,
								globalStore.maxSuggestMealExtraIngredients.set
							);
						}}
						aria-label={t(
							'preferences.recommendation.maxExtraIngredients.aria'
						)}
						title={t(
							'preferences.recommendation.maxExtraIngredients.aria'
						)}
						popoverProps={popoverProps}
						classNames={capSelectClassNames}
					>
						{({ label, value }) => {
							const itemLabel =
								value === null
									? t('preferences.recommendation.unlimited')
									: label;
							return (
								<SelectItem
									key={value === null ? '' : value.toString()}
									textValue={itemLabel}
								>
									{itemLabel}
								</SelectItem>
							);
						}}
					</Select>
				</div>
			</div>
		</>
	);
});
