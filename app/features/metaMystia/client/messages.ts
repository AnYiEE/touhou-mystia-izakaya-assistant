import { type TLocalizedMessageTable } from '@/shared/i18n/messages';

const META_MYSTIA_MESSAGES_ZH_CN = {
	'metaMystia.actions.docs': '阅读使用文档',
	'metaMystia.actions.download': '下载与安装',
	'metaMystia.community.github': 'GitHub仓库',
	'metaMystia.community.qqGroup': 'QQ群{number}',
	'metaMystia.community.subTitle': '遇到问题或有新想法，欢迎来这里找我们',
	'metaMystia.community.title': '加入社区',
	'metaMystia.cta.description': '下载并安装，几分钟就能开张',
	'metaMystia.cta.title': '叫上朋友，一起经营夜雀食堂',
	'metaMystia.features.multiplayer.description':
		'一人开房，好友加入。白天各忙各的，夜里一起做菜、上菜、招待客人。',
	'metaMystia.features.multiplayer.title': '多人联机',
	'metaMystia.features.skins.description':
		'支持游戏内、DLC和ResourceEx服装，换装后会同步给房间里所有人。',
	'metaMystia.features.skins.title': '皮肤系统',
	'metaMystia.features.solo.description':
		'单人游玩也能体验ResourceEx的新稀客、料理、酒水与羁绊剧情。',
	'metaMystia.features.solo.title': '单人也能玩',
	'metaMystia.features.subTitle': '安装之后，你可以这样玩',
	'metaMystia.features.title': '玩法亮点',
	'metaMystia.hero.kicker': '《东方夜雀食堂》非官方模组（Mod）',
	'metaMystia.hero.note':
		'和朋友一起经营食堂，或单人体验全新的稀客、料理与剧情',
	'metaMystia.hero.tag.content': '内容扩展',
	'metaMystia.hero.tag.multiplayer': '多人联机',
	'metaMystia.hero.tag.openSource': '免费开源',
	'metaMystia.hero.tagline.highlight': '真正“热闹”起来',
	'metaMystia.hero.tagline.prefix': '让原本只能单人游玩的夜雀食堂，',
	'metaMystia.links.docs': 'MetaMystia使用文档',
	'metaMystia.links.download': 'MetaMystia安装指南',
	'metaMystia.showcase.groups.beverages': '新酒水',
	'metaMystia.showcase.groups.clothes': '新服装',
	'metaMystia.showcase.groups.foods': '新料理',
	'metaMystia.showcase.groups.guests': '新稀客',
	'metaMystia.showcase.groups.ingredients': '新食材',
	'metaMystia.showcase.subTitle': '以下内容来自示例资源包，单人游玩同样可用',
	'metaMystia.showcase.title': 'ResourceEx内容扩展',
	'metaMystia.showcase.total': '共{count}{unit}',
	'metaMystia.showcase.units.beverages': '款',
	'metaMystia.showcase.units.clothes': '套',
	'metaMystia.showcase.units.foods': '道',
	'metaMystia.showcase.units.guests': '位',
	'metaMystia.showcase.units.ingredients': '种',
	'metaMystia.showcase.viewCatalog': '查看图鉴',
	'metaMystia.videos.subTitle': '十人同屏的夜雀食堂是什么样？',
	'metaMystia.videos.title': '联机实况',
	'metaMystia.videos.watchOnBilibili': '在哔哩哔哩观看：{title}',
} as const;

export type TMetaMystiaMessageKey = keyof typeof META_MYSTIA_MESSAGES_ZH_CN;

export const metaMystiaMessages = {
	en: {
		'metaMystia.actions.docs': 'Read the documentation',
		'metaMystia.actions.download': 'Download & install',
		'metaMystia.community.github': 'GitHub repository',
		'metaMystia.community.qqGroup': 'QQ group {number}',
		'metaMystia.community.subTitle':
			'Have a question or an idea? Come find us here',
		'metaMystia.community.title': 'Join the community',
		'metaMystia.cta.description':
			'Download and install — you can open for business in minutes',
		'metaMystia.cta.title':
			'Bring your friends and run the izakaya together',
		'metaMystia.features.multiplayer.description':
			'One player hosts and friends join. Work on your own during the day, then cook, serve, and greet guests together at night.',
		'metaMystia.features.multiplayer.title': 'Multiplayer',
		'metaMystia.features.skins.description':
			'Supports in-game, DLC, and ResourceEx outfits; changing clothes syncs to everyone in the room.',
		'metaMystia.features.skins.title': 'Skin system',
		'metaMystia.features.solo.description':
			"Even in single player, you can experience ResourceEx's new special guests, foods, beverages, and bond stories.",
		'metaMystia.features.solo.title': 'Single-player friendly',
		'metaMystia.features.subTitle':
			'Once installed, here is how you can play',
		'metaMystia.features.title': 'Gameplay highlights',
		'metaMystia.hero.kicker':
			"An unofficial mod for Touhou Mystia's Izakaya",
		'metaMystia.hero.note':
			'Run the izakaya with friends, or enjoy new special guests, foods, and stories in single player',
		'metaMystia.hero.tag.content': 'Content expansion',
		'metaMystia.hero.tag.multiplayer': 'Multiplayer',
		'metaMystia.hero.tag.openSource': 'Free & open source',
		'metaMystia.hero.tagline.highlight': 'truly lively',
		'metaMystia.hero.tagline.prefix':
			"Makes Touhou Mystia's Izakaya, once single-player only, ",
		'metaMystia.links.docs': 'MetaMystia documentation',
		'metaMystia.links.download': 'MetaMystia installation guide',
		'metaMystia.showcase.groups.beverages': 'New beverages',
		'metaMystia.showcase.groups.clothes': 'New clothing',
		'metaMystia.showcase.groups.foods': 'New foods',
		'metaMystia.showcase.groups.guests': 'New special guests',
		'metaMystia.showcase.groups.ingredients': 'New ingredients',
		'metaMystia.showcase.subTitle':
			'The following content comes from the example resource pack and is available in single player too',
		'metaMystia.showcase.title': 'ResourceEx content expansion',
		'metaMystia.showcase.total': '{count} {unit}',
		'metaMystia.showcase.units.beverages': 'drinks',
		'metaMystia.showcase.units.clothes': 'outfits',
		'metaMystia.showcase.units.foods': 'recipes',
		'metaMystia.showcase.units.guests': 'guests',
		'metaMystia.showcase.units.ingredients': 'ingredients',
		'metaMystia.showcase.viewCatalog': 'View the catalog',
		'metaMystia.videos.subTitle':
			"What does a ten-player Touhou Mystia's Izakaya look like?",
		'metaMystia.videos.title': 'Multiplayer in action',
		'metaMystia.videos.watchOnBilibili': 'Watch on Bilibili: {title}',
	},
	ja: {
		'metaMystia.actions.docs': '使用ドキュメントを読む',
		'metaMystia.actions.download': 'ダウンロードとインストール',
		'metaMystia.community.github': 'GitHubリポジトリ',
		'metaMystia.community.qqGroup': 'QQグループ{number}',
		'metaMystia.community.subTitle':
			'困ったことや新しいアイデアがあれば、ぜひここで声をかけてください',
		'metaMystia.community.title': 'コミュニティに参加',
		'metaMystia.cta.description':
			'ダウンロードしてインストールすれば、数分で開店できます',
		'metaMystia.cta.title': '友達を呼んで、一緒に夜雀食堂を切り盛りしよう',
		'metaMystia.features.multiplayer.description':
			'一人がルームを立てて友達が参加。昼はそれぞれ自由に過ごし、夜は一緒に料理を作って運び、お客さんをもてなします。',
		'metaMystia.features.multiplayer.title': 'マルチプレイ',
		'metaMystia.features.skins.description':
			'ゲーム内・DLC・ResourceExの衣装に対応。着替えるとルーム内の全員に同期されます。',
		'metaMystia.features.skins.title': 'スキンシステム',
		'metaMystia.features.solo.description':
			'シングルプレイでも、ResourceExの新しいレア客や料理、飲み物、絆ストーリーを体験できます。',
		'metaMystia.features.solo.title': 'ソロでも楽しめる',
		'metaMystia.features.subTitle':
			'インストール後は、こんな遊び方ができます',
		'metaMystia.features.title': 'ゲームプレイの見どころ',
		'metaMystia.hero.kicker': '『東方夜雀食堂』の非公式Mod',
		'metaMystia.hero.note':
			'友達と一緒に食堂を経営したり、ソロで新しいレア客や料理、ストーリーを体験できます',
		'metaMystia.hero.tag.content': 'コンテンツ拡張',
		'metaMystia.hero.tag.multiplayer': 'マルチプレイ',
		'metaMystia.hero.tag.openSource': '無料・オープンソース',
		'metaMystia.hero.tagline.highlight': '本当に「賑やか」に',
		'metaMystia.hero.tagline.prefix':
			'シングルプレイ専用だった夜雀食堂を、',
		'metaMystia.links.docs': 'MetaMystia使用ドキュメント',
		'metaMystia.links.download': 'MetaMystiaインストールガイド',
		'metaMystia.showcase.groups.beverages': '新飲み物',
		'metaMystia.showcase.groups.clothes': '新衣装',
		'metaMystia.showcase.groups.foods': '新料理',
		'metaMystia.showcase.groups.guests': '新レア客',
		'metaMystia.showcase.groups.ingredients': '新食材',
		'metaMystia.showcase.subTitle':
			'以下の内容はサンプルリソースパックによるもので、シングルプレイでも利用できます',
		'metaMystia.showcase.title': 'ResourceExコンテンツ拡張',
		'metaMystia.showcase.total': '{count}{unit}',
		'metaMystia.showcase.units.beverages': '種',
		'metaMystia.showcase.units.clothes': '着',
		'metaMystia.showcase.units.foods': '品',
		'metaMystia.showcase.units.guests': '名',
		'metaMystia.showcase.units.ingredients': '種類',
		'metaMystia.showcase.viewCatalog': '図鑑を見る',
		'metaMystia.videos.subTitle': '10人が同じ画面で遊ぶ夜雀食堂とは？',
		'metaMystia.videos.title': 'マルチプレイ実況',
		'metaMystia.videos.watchOnBilibili': 'Bilibiliで視聴：{title}',
	},
	ko: {
		'metaMystia.actions.docs': '사용 문서 읽기',
		'metaMystia.actions.download': '다운로드 및 설치',
		'metaMystia.community.github': 'GitHub 저장소',
		'metaMystia.community.qqGroup': 'QQ 그룹 {number}',
		'metaMystia.community.subTitle':
			'문제가 있거나 새로운 아이디어가 있다면 여기에서 만나요',
		'metaMystia.community.title': '커뮤니티 참여',
		'metaMystia.cta.description':
			'다운로드하고 설치하면 몇 분 만에 문을 열 수 있습니다',
		'metaMystia.cta.title': '친구를 불러 함께 동방 야작식당을 운영하세요',
		'metaMystia.features.multiplayer.description':
			'한 명이 방을 열면 친구들이 참가합니다. 낮에는 각자 일하고, 밤에는 함께 요리하고 서빙하며 손님을 맞이합니다.',
		'metaMystia.features.multiplayer.title': '멀티플레이',
		'metaMystia.features.skins.description':
			'게임 내, DLC, ResourceEx 의상을 지원하며, 옷을 갈아입으면 방 안의 모든 사람에게 동기화됩니다.',
		'metaMystia.features.skins.title': '스킨 시스템',
		'metaMystia.features.solo.description':
			'싱글 플레이에서도 ResourceEx의 새로운 희귀 손님과 요리, 음료, 인연 스토리를 즐길 수 있습니다.',
		'metaMystia.features.solo.title': '싱글 플레이도 가능',
		'metaMystia.features.subTitle': '설치 후에는 이렇게 즐길 수 있습니다',
		'metaMystia.features.title': '게임플레이 하이라이트',
		'metaMystia.hero.kicker': '《동방 야작식당》 비공식 모드',
		'metaMystia.hero.note':
			'친구와 함께 식당을 운영하거나, 싱글 플레이로 새로운 희귀 손님과 요리, 스토리를 즐겨 보세요',
		'metaMystia.hero.tag.content': '콘텐츠 확장',
		'metaMystia.hero.tag.multiplayer': '멀티플레이',
		'metaMystia.hero.tag.openSource': '무료 오픈 소스',
		'metaMystia.hero.tagline.highlight': '정말로 활기차게',
		'metaMystia.hero.tagline.prefix':
			'싱글 플레이 전용이었던 동방 야작식당을, ',
		'metaMystia.links.docs': 'MetaMystia 사용 문서',
		'metaMystia.links.download': 'MetaMystia 설치 가이드',
		'metaMystia.showcase.groups.beverages': '새 음료',
		'metaMystia.showcase.groups.clothes': '새 의상',
		'metaMystia.showcase.groups.foods': '새 요리',
		'metaMystia.showcase.groups.guests': '새 희귀 손님',
		'metaMystia.showcase.groups.ingredients': '새 재료',
		'metaMystia.showcase.subTitle':
			'아래 콘텐츠는 예시 리소스 팩에서 제공되며, 싱글 플레이에서도 이용할 수 있습니다',
		'metaMystia.showcase.title': 'ResourceEx 콘텐츠 확장',
		'metaMystia.showcase.total': '총 {count}{unit}',
		'metaMystia.showcase.units.beverages': '종류',
		'metaMystia.showcase.units.clothes': '벌',
		'metaMystia.showcase.units.foods': '가지',
		'metaMystia.showcase.units.guests': '명',
		'metaMystia.showcase.units.ingredients': '가지',
		'metaMystia.showcase.viewCatalog': '도감 보기',
		'metaMystia.videos.subTitle':
			'10명이 한 화면에서 즐기는 동방 야작식당은 어떤 모습일까요?',
		'metaMystia.videos.title': '멀티플레이 실황',
		'metaMystia.videos.watchOnBilibili': '빌리빌리에서 보기: {title}',
	},
	'zh-CN': META_MYSTIA_MESSAGES_ZH_CN,
	'zh-TW': {
		'metaMystia.actions.docs': '閱讀使用文件',
		'metaMystia.actions.download': '下載與安裝',
		'metaMystia.community.github': 'GitHub倉庫',
		'metaMystia.community.qqGroup': 'QQ群{number}',
		'metaMystia.community.subTitle':
			'遇到問題或是有新想法，歡迎來這裡找我們',
		'metaMystia.community.title': '加入社群',
		'metaMystia.cta.description': '下載並安裝，幾分鐘就能開張',
		'metaMystia.cta.title': '叫上朋友，一起經營夜雀食堂',
		'metaMystia.features.multiplayer.description':
			'一人開房，好友加入。白天各忙各的，夜裡一起做菜、上菜、招待客人。',
		'metaMystia.features.multiplayer.title': '多人連線',
		'metaMystia.features.skins.description':
			'支援遊戲內、DLC和ResourceEx服裝，換裝後會同步給房間裡所有人。',
		'metaMystia.features.skins.title': '外觀系統',
		'metaMystia.features.solo.description':
			'單人遊玩也能體驗ResourceEx的新稀客、料理、酒水與羈絆劇情。',
		'metaMystia.features.solo.title': '單人也能玩',
		'metaMystia.features.subTitle': '安裝之後，你可以這樣玩',
		'metaMystia.features.title': '玩法亮點',
		'metaMystia.hero.kicker': '《東方夜雀食堂》非官方模組（Mod）',
		'metaMystia.hero.note':
			'和朋友一起經營食堂，或單人體驗全新的稀客、料理與劇情',
		'metaMystia.hero.tag.content': '內容擴充',
		'metaMystia.hero.tag.multiplayer': '多人連線',
		'metaMystia.hero.tag.openSource': '免費開源',
		'metaMystia.hero.tagline.highlight': '真正「熱鬧」起來',
		'metaMystia.hero.tagline.prefix': '讓原本只能單人遊玩的夜雀食堂，',
		'metaMystia.links.docs': 'MetaMystia使用文件',
		'metaMystia.links.download': 'MetaMystia安裝指南',
		'metaMystia.showcase.groups.beverages': '新酒水',
		'metaMystia.showcase.groups.clothes': '新服裝',
		'metaMystia.showcase.groups.foods': '新料理',
		'metaMystia.showcase.groups.guests': '新稀客',
		'metaMystia.showcase.groups.ingredients': '新食材',
		'metaMystia.showcase.subTitle':
			'以下內容來自範例資源包，單人遊玩同樣可用',
		'metaMystia.showcase.title': 'ResourceEx內容擴充',
		'metaMystia.showcase.total': '共{count}{unit}',
		'metaMystia.showcase.units.beverages': '款',
		'metaMystia.showcase.units.clothes': '套',
		'metaMystia.showcase.units.foods': '道',
		'metaMystia.showcase.units.guests': '位',
		'metaMystia.showcase.units.ingredients': '種',
		'metaMystia.showcase.viewCatalog': '查看圖鑑',
		'metaMystia.videos.subTitle': '十人同畫面的夜雀食堂是什麼樣？',
		'metaMystia.videos.title': '連線實況',
		'metaMystia.videos.watchOnBilibili': '在嗶哩嗶哩觀看：{title}',
	},
} as const satisfies TLocalizedMessageTable<TMetaMystiaMessageKey>;
