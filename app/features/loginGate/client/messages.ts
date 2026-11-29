import { type TLocalizedMessageTable } from '@/shared/i18n/messages';

const LOGIN_GATE_MESSAGES_ZH_CN = {
	'loginGate.action.login': '登录账号',
	'loginGate.action.suppress': '本次不再提示',
	'loginGate.count.dialogues.one': '登录后还可查看{count}条对话',
	'loginGate.count.dialogues.other': '登录后还可查看{count}条对话',
	'loginGate.count.levels.one': '登录后还可查看{count}个等级的简介',
	'loginGate.count.levels.other': '登录后还可查看{count}个等级的简介',
	'loginGate.count.recommendations.one': '登录后还可查看{count}组推荐',
	'loginGate.count.recommendations.other': '登录后还可查看{count}组推荐',
	'loginGate.reason':
		'登录后，此浏览器中保存的偏好设置、营业预设和顾客套餐会自动同步到账号，在其他设备上也能继续使用相同配置。如果暂时不需要同步，可以选择“本次不再提示”继续使用。',
	'loginGate.reason.force':
		'登录后即可继续使用此功能，此浏览器中保存的偏好设置、营业预设和顾客套餐也会同步到账号，在其他设备上继续使用相同配置。',
	'loginGate.title.catalogItemDetails': '我们建议您登录',
	'loginGate.title.force.save': '登录后保存套餐',
	'loginGate.title.force.view': '登录后继续查看',
	'loginGate.title.guestDetails': '我们建议您登录',
	'loginGate.title.mealSave': '保存前建议登录',
	'loginGate.title.specialGuestPlans': '查看自动推荐套餐',
	'loginGate.title.suggestedMeals': '查看本次推荐结果',
} as const;

export type TLoginGateMessageKey = keyof typeof LOGIN_GATE_MESSAGES_ZH_CN;

export const loginGateMessages = {
	en: {
		'loginGate.action.login': 'Sign in',
		'loginGate.action.suppress': 'Don’t ask again this session',
		'loginGate.count.dialogues.one':
			'Sign in to view {count} more chat message',
		'loginGate.count.dialogues.other':
			'Sign in to view {count} more chat messages',
		'loginGate.count.levels.one':
			'Sign in to view {count} more level description',
		'loginGate.count.levels.other':
			'Sign in to view {count} more level descriptions',
		'loginGate.count.recommendations.one':
			'Sign in to view {count} more recommendation',
		'loginGate.count.recommendations.other':
			'Sign in to view {count} more recommendations',
		'loginGate.reason':
			'Signing in automatically syncs your saved preferences, business plans, and guest meals from this browser to your account, so you can use the same setup on your other devices. If you do not need syncing right now, choose “Don’t ask again this session” to keep using the assistant.',
		'loginGate.reason.force':
			'Sign in to continue using this feature. Your saved preferences, business plans, and guest meals in this browser will also sync to your account so you can use the same setup on other devices.',
		'loginGate.title.catalogItemDetails': 'We recommend signing in',
		'loginGate.title.force.save': 'Sign in to save the meal',
		'loginGate.title.force.view': 'Sign in to continue viewing',
		'loginGate.title.guestDetails': 'We recommend signing in',
		'loginGate.title.mealSave': 'We recommend signing in before saving',
		'loginGate.title.specialGuestPlans': 'See all auto recommendations',
		'loginGate.title.suggestedMeals': 'See all recommendations',
	},
	ja: {
		'loginGate.action.login': 'ログイン',
		'loginGate.action.suppress': '今回は表示しない',
		'loginGate.count.dialogues.one':
			'ログインすると、残り{count}件の会話を表示できます',
		'loginGate.count.dialogues.other':
			'ログインすると、残り{count}件の会話を表示できます',
		'loginGate.count.levels.one':
			'ログインすると、残り{count}件のレベル紹介を表示できます',
		'loginGate.count.levels.other':
			'ログインすると、残り{count}件のレベル紹介を表示できます',
		'loginGate.count.recommendations.one':
			'ログインすると、残り{count}件のおすすめを表示できます',
		'loginGate.count.recommendations.other':
			'ログインすると、残り{count}件のおすすめを表示できます',
		'loginGate.reason':
			'ログインすると、このブラウザに保存されている設定、営業プリセット、セットメニューがアカウントへ自動的に同期され、他の端末でも同じ設定をそのまま使えます。今すぐ同期が不要であれば、「今回は表示しない」を選んでそのまま利用できます。',
		'loginGate.reason.force':
			'ログインすると、この機能を引き続き利用できます。このブラウザに保存されている設定、営業プリセット、セットメニューもアカウントへ自動的に同期され、他の端末でも同じ設定を使えます。',
		'loginGate.title.catalogItemDetails': 'ログインをおすすめします',
		'loginGate.title.force.save': 'ログインしてセットメニューを保存',
		'loginGate.title.force.view': 'ログインして続きを表示',
		'loginGate.title.guestDetails': 'ログインをおすすめします',
		'loginGate.title.mealSave': '保存前にログインをおすすめします',
		'loginGate.title.specialGuestPlans': '自動推薦をすべて見る',
		'loginGate.title.suggestedMeals': '今回の推薦結果をすべて見る',
	},
	ko: {
		'loginGate.action.login': '로그인',
		'loginGate.action.suppress': '이번에는 다시 표시 안 함',
		'loginGate.count.dialogues.one':
			'로그인하면 나머지 대화 {count}개를 볼 수 있습니다',
		'loginGate.count.dialogues.other':
			'로그인하면 나머지 대화 {count}개를 볼 수 있습니다',
		'loginGate.count.levels.one':
			'로그인하면 나머지 레벨 소개 {count}개를 볼 수 있습니다',
		'loginGate.count.levels.other':
			'로그인하면 나머지 레벨 소개 {count}개를 볼 수 있습니다',
		'loginGate.count.recommendations.one':
			'로그인하면 나머지 추천 {count}개를 볼 수 있습니다',
		'loginGate.count.recommendations.other':
			'로그인하면 나머지 추천 {count}개를 볼 수 있습니다',
		'loginGate.reason':
			'로그인하면 이 브라우저에 저장된 환경 설정, 영업 프리셋, 손님 세트 메뉴가 계정에 자동으로 동기화되어 다른 기기에서도 같은 설정을 그대로 사용할 수 있습니다. 지금 동기화가 필요하지 않다면 “이번에는 다시 표시 안 함”을 선택하고 계속 사용할 수 있습니다.',
		'loginGate.reason.force':
			'로그인하면 이 기능을 계속 사용할 수 있습니다. 이 브라우저에 저장된 환경 설정, 영업 프리셋, 손님 세트 메뉴도 계정에 자동으로 동기화되어 다른 기기에서 같은 설정을 사용할 수 있습니다.',
		'loginGate.title.catalogItemDetails': '로그인을 권장합니다',
		'loginGate.title.force.save': '로그인 후 세트 메뉴 저장',
		'loginGate.title.force.view': '로그인 후 계속 보기',
		'loginGate.title.guestDetails': '로그인을 권장합니다',
		'loginGate.title.mealSave': '저장하기 전에 로그인을 권장합니다',
		'loginGate.title.specialGuestPlans': '자동 추천 세트 메뉴 전체 보기',
		'loginGate.title.suggestedMeals': '추천 결과 전체 보기',
	},
	'zh-CN': LOGIN_GATE_MESSAGES_ZH_CN,
	'zh-TW': {
		'loginGate.action.login': '登入帳號',
		'loginGate.action.suppress': '本次不再提示',
		'loginGate.count.dialogues.one': '登入後還可查看{count}條對話',
		'loginGate.count.dialogues.other': '登入後還可查看{count}條對話',
		'loginGate.count.levels.one': '登入後還可查看{count}個等級的簡介',
		'loginGate.count.levels.other': '登入後還可查看{count}個等級的簡介',
		'loginGate.count.recommendations.one': '登入後還可查看{count}組推薦',
		'loginGate.count.recommendations.other': '登入後還可查看{count}組推薦',
		'loginGate.reason':
			'登入後，此瀏覽器中儲存的偏好設定、營業預設和顧客套餐會自動同步至帳號，讓您在其他裝置上也能繼續使用相同設定。暫時不需要同步時，可以選擇「本次不再提示」繼續使用。',
		'loginGate.reason.force':
			'登入後即可繼續使用此功能，此瀏覽器中儲存的偏好設定、營業預設和顧客套餐也會同步至帳號，讓您在其他裝置上繼續使用相同設定。',
		'loginGate.title.catalogItemDetails': '我們建議您登入',
		'loginGate.title.force.save': '登入後儲存套餐',
		'loginGate.title.force.view': '登入後繼續查看',
		'loginGate.title.guestDetails': '我們建議您登入',
		'loginGate.title.mealSave': '儲存前建議登入',
		'loginGate.title.specialGuestPlans': '查看自動推薦套餐',
		'loginGate.title.suggestedMeals': '查看本次推薦結果',
	},
} as const satisfies TLocalizedMessageTable<TLoginGateMessageKey>;
