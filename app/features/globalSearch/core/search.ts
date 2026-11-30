import type {
	IGlobalSearchIndexField,
	IGlobalSearchIndexItem,
	IGlobalSearchMatchedField,
	IGlobalSearchQueryAst,
	IGlobalSearchResult,
	TGlobalSearchSection,
} from '@/features/globalSearch/contracts';

import { DEFAULT_LOCALE, type TLocale } from '@/shared/i18n/locale';
import { getPinyin } from '@/shared/utilities/pinyin/getPinyin';
import { processPinyin } from '@/shared/utilities/pinyin/processPinyin';
import {
	compareLocalizedName,
	getHangulInitials,
} from '@/shared/utilities/search/localeNameMatch';
import { numberSort } from '@/shared/utilities/sort/numberSort';
import { pinyinSort } from '@/shared/utilities/sort/pinyinSort';

import {
	GLOBAL_SEARCH_MAX_RESULTS,
	checkGlobalSearchFieldTypeMatches,
	checkGlobalSearchSectionMatches,
} from './constants';
import { normalizeSearchMatchText } from './text';

const MATCH_SCORE = {
	contains: 70,
	exact: 120,
	fuzzy: 35,
	pinyin: 55,
	pinyinInitial: 50,
	prefix: 95,
} as const;
const CONTEXT_SECTION_SCORE = 120;
const PINYIN_KEYWORD_PATTERN = /^[a-z]+$/u;
const CHOSEONG_KEYWORD_PATTERN = /^[\u3131-\u314E]+$/u;

interface IPreparedSearchField {
	hangulInitials?: string;
	normalizedText: string;
	pinyin?: { firstLetters: string; full: string };
}

const preparedSearchFieldCache = new WeakMap<
	IGlobalSearchIndexField,
	Map<TLocale, IPreparedSearchField>
>();

function isSubsequence(needle: string, haystack: string) {
	let needleIndex = 0;

	for (const char of haystack) {
		if (char === needle[needleIndex]) {
			needleIndex += 1;
		}
		if (needleIndex === needle.length) {
			return true;
		}
	}

	return false;
}

function getPreparedSearchField(
	field: IGlobalSearchIndexField,
	locale: TLocale
) {
	let localeCache = preparedSearchFieldCache.get(field);
	if (localeCache === undefined) {
		localeCache = new Map();
		preparedSearchFieldCache.set(field, localeCache);
	}

	const cachedField = localeCache.get(locale);
	if (cachedField !== undefined) {
		return cachedField;
	}

	const preparedField: IPreparedSearchField = {
		normalizedText: normalizeSearchMatchText(field.text, locale),
	};
	localeCache.set(locale, preparedField);

	return preparedField;
}

function getPreparedFieldPinyin(
	fieldText: string,
	preparedField: IPreparedSearchField
) {
	if (preparedField.pinyin !== undefined) {
		return preparedField.pinyin;
	}

	const { pinyinFirstLetters, pinyinWithoutTone } = processPinyin(
		getPinyin(fieldText)
	);

	const pinyin = {
		firstLetters: pinyinFirstLetters,
		full: pinyinWithoutTone.join(''),
	};
	preparedField.pinyin = pinyin;

	return pinyin;
}

function getPreparedFieldHangulInitials(
	fieldText: string,
	preparedField: IPreparedSearchField
) {
	preparedField.hangulInitials ??= getHangulInitials(fieldText);

	return preparedField.hangulInitials;
}

function getBaseMatchScore({
	field,
	locale,
	normalizedKeyword,
	preparedField,
	trimmedKeyword,
}: {
	field: IGlobalSearchIndexField;
	locale: TLocale;
	normalizedKeyword: string;
	preparedField: IPreparedSearchField;
	trimmedKeyword: string;
}) {
	if (
		normalizedKeyword.length === 0 ||
		preparedField.normalizedText.length === 0
	) {
		return 0;
	}

	if (preparedField.normalizedText === normalizedKeyword) {
		return MATCH_SCORE.exact;
	}
	if (preparedField.normalizedText.startsWith(normalizedKeyword)) {
		return MATCH_SCORE.prefix;
	}
	if (preparedField.normalizedText.includes(normalizedKeyword)) {
		return MATCH_SCORE.contains;
	}

	if (
		locale.startsWith('zh') &&
		PINYIN_KEYWORD_PATTERN.test(normalizedKeyword)
	) {
		const pinyin = getPreparedFieldPinyin(field.text, preparedField);
		if (pinyin.full.includes(normalizedKeyword)) {
			return MATCH_SCORE.pinyin;
		}
		if (pinyin.firstLetters.includes(normalizedKeyword)) {
			return MATCH_SCORE.pinyinInitial;
		}
	}
	if (
		locale === 'ko' &&
		CHOSEONG_KEYWORD_PATTERN.test(trimmedKeyword) &&
		getPreparedFieldHangulInitials(field.text, preparedField).includes(
			trimmedKeyword
		)
	) {
		return MATCH_SCORE.pinyinInitial;
	}
	if (isSubsequence(normalizedKeyword, preparedField.normalizedText)) {
		return MATCH_SCORE.fuzzy;
	}

	return 0;
}

function createSnippet(keyword: string, text: string) {
	const normalizedKeyword = keyword.trim().toLowerCase();
	const normalizedText = text.toLowerCase();
	const index = normalizedText.indexOf(normalizedKeyword);

	if (index === -1 || text.length <= 36) {
		return text.length > 36 ? `${text.slice(0, 36)}...` : text;
	}

	const start = Math.max(0, index - 12);
	const end = Math.min(text.length, index + normalizedKeyword.length + 18);
	const prefix = start > 0 ? '...' : '';
	const suffix = end < text.length ? '...' : '';

	return `${prefix}${text.slice(start, end)}${suffix}`;
}

function matchFields(
	fields: ReadonlyArray<IGlobalSearchIndexField>,
	keyword: string,
	locale: TLocale
): IGlobalSearchMatchedField[] {
	const normalizedKeyword = normalizeSearchMatchText(keyword, locale);
	const trimmedKeyword = keyword.trim();

	return fields
		.flatMap<IGlobalSearchMatchedField>((field) => {
			const baseScore = getBaseMatchScore({
				field,
				locale,
				normalizedKeyword,
				preparedField: getPreparedSearchField(field, locale),
				trimmedKeyword,
			});
			if (baseScore === 0) {
				return [];
			}

			return [
				{
					field,
					keyword,
					score: baseScore * field.weight,
					snippet: createSnippet(keyword, field.text),
				},
			];
		})
		.sort((a, b) => numberSort(b.score, a.score));
}

function getContextBoost(
	section: TGlobalSearchSection,
	contextSection?: null | TGlobalSearchSection
) {
	return contextSection !== null &&
		contextSection !== undefined &&
		checkGlobalSearchSectionMatches(contextSection, section)
		? CONTEXT_SECTION_SCORE
		: 0;
}

export function searchGlobalIndex({
	ast,
	contextSection,
	index,
	limit = GLOBAL_SEARCH_MAX_RESULTS,
	locale = DEFAULT_LOCALE,
}: {
	ast: IGlobalSearchQueryAst;
	contextSection?: null | TGlobalSearchSection;
	index: ReadonlyArray<IGlobalSearchIndexItem>;
	limit?: number;
	locale?: TLocale;
}): IGlobalSearchResult[] {
	const hasQuery =
		ast.resultSection !== null ||
		ast.fieldConditions.some(({ keyword }) => keyword.length > 0) ||
		ast.freeKeywords.length > 0;

	if (!hasQuery) {
		return [];
	}

	return index
		.flatMap<IGlobalSearchResult>((item) => {
			if (
				ast.resultSection !== null &&
				!checkGlobalSearchSectionMatches(
					ast.resultSection,
					item.section
				)
			) {
				return [];
			}

			const matches: IGlobalSearchMatchedField[] = [];
			const scoreParts: number[] = [];

			for (const condition of ast.fieldConditions) {
				if (condition.keyword.length === 0) {
					continue;
				}

				const fields = item.fields.filter(({ fieldType }) =>
					checkGlobalSearchFieldTypeMatches(
						condition.fieldType,
						fieldType
					)
				);
				const fieldMatches = matchFields(
					fields,
					condition.keyword,
					locale
				);
				const [bestMatch] = fieldMatches;
				if (bestMatch === undefined) {
					return [];
				}
				matches.push(...fieldMatches);
				scoreParts.push(bestMatch.score);
			}

			for (const keyword of ast.freeKeywords) {
				const fieldMatches = matchFields(item.fields, keyword, locale);
				const [bestMatch] = fieldMatches;
				if (bestMatch === undefined) {
					return [];
				}
				matches.push(...fieldMatches);
				scoreParts.push(bestMatch.score);
			}

			if (
				matches.length === 0 &&
				ast.resultSection !== null &&
				checkGlobalSearchSectionMatches(ast.resultSection, item.section)
			) {
				const nameField = item.fields.find(
					({ fieldType }) => fieldType === 'name'
				);
				if (nameField !== undefined) {
					const score = nameField.weight * 5;
					matches.push({
						field: nameField,
						keyword: item.name,
						score,
						snippet: item.name,
					});
					scoreParts.push(score);
				}
			}

			const score =
				Math.sumPrecise(scoreParts) +
				getContextBoost(item.section, contextSection);

			return [{ item, matches, score }];
		})
		.sort(
			(a, b) =>
				numberSort(b.score, a.score) ||
				(locale.startsWith('zh')
					? pinyinSort(a.item.name, b.item.name)
					: compareLocalizedName(a.item.name, b.item.name, locale))
		)
		.slice(0, limit);
}
