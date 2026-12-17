import { type TLocalizedMessageTable } from '@/shared/i18n/messages';

const SCROLL_PERFORMANCE_MESSAGES_ZH_CN = {
	'preferences.scrollPerformance.body': '可以试试关闭「{setting}」',
	'preferences.scrollPerformance.dismiss': '收起',
	'preferences.scrollPerformance.openSettings': '前往设置',
	'preferences.scrollPerformance.title': '画面不太顺畅？',
} as const;

type TScrollPerformanceMessageKey =
	keyof typeof SCROLL_PERFORMANCE_MESSAGES_ZH_CN;

export const scrollPerformanceMessages = {
	en: {
		'preferences.scrollPerformance.body': 'Try turning off “{setting}”.',
		'preferences.scrollPerformance.dismiss': 'Dismiss',
		'preferences.scrollPerformance.openSettings': 'Open settings',
		'preferences.scrollPerformance.title': 'Does the page feel choppy?',
	},
	ja: {
		'preferences.scrollPerformance.body':
			'「{setting}」をオフにしてみてください。',
		'preferences.scrollPerformance.dismiss': '閉じる',
		'preferences.scrollPerformance.openSettings': '設定を開く',
		'preferences.scrollPerformance.title': '画面の動きがカクつくときは',
	},
	ko: {
		'preferences.scrollPerformance.body': '‘{setting}’ 옵션을 꺼 보세요.',
		'preferences.scrollPerformance.dismiss': '닫기',
		'preferences.scrollPerformance.openSettings': '설정 열기',
		'preferences.scrollPerformance.title': '화면이 버벅거리나요?',
	},
	'zh-CN': SCROLL_PERFORMANCE_MESSAGES_ZH_CN,
	'zh-TW': {
		'preferences.scrollPerformance.body': '可以試試關閉「{setting}」',
		'preferences.scrollPerformance.dismiss': '收起',
		'preferences.scrollPerformance.openSettings': '前往設定',
		'preferences.scrollPerformance.title': '畫面不太順暢？',
	},
} as const satisfies TLocalizedMessageTable<TScrollPerformanceMessageKey>;
