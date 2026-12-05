'use client';

import { Fragment } from 'react';

import Heading from '@/design/ui/components/heading';
import Link from '@/design/ui/components/link';

import {
	BILIBILI_AUTHOR_LINK,
	CHANGELOG_LOCALIZED,
	type TChangelogChange,
} from '@/features/about/client/changelogLocalization';
import { aboutMessages } from '@/features/about/client/messages';
import { trackEvent } from '@/features/analytics/client/trackEvent';
import { appShellMessages } from '@/features/appShell/client/messages';
import { SITE_LINKS } from '@/features/appShell/links';

import { useI18n } from '@/shared/i18n/useI18n';

const links = SITE_LINKS;

function renderChangelogChange(change: TChangelogChange) {
	if (typeof change === 'string') {
		return change;
	}

	return (
		<>
			{change.prefix}
			<Link
				isExternal
				showAnchorIcon
				href={change.href}
				className="rounded-small"
			>
				{change.label}
			</Link>
			{change.suffix}
		</>
	);
}

/* eslint-disable sort-keys -- Changelog entries keep version before changes for release-note readability. */
const changelog = [
	{ version: 'v0.1', changes: ['新增：料理、酒水和食材页面。'] },
	{
		version: 'v0.2',
		changes: [
			'新增：稀客套餐搭配页面。',
			'新增：支持导出稀客套餐搭配数据。',
			'新增：支持作为渐进式网络应用程序安装。',
			'新增：支持离线访问。',
			'新增：页面主题“雀食堂”。',
		],
	},
	{
		version: 'v0.3',
		changes: ['新增：普客套餐搭配页面。', '新增：稀客套餐评级功能。'],
	},
	{
		version: 'v0.4',
		changes: [
			'新增：支持设置全局的“流行喜爱”或“流行厌恶”趋势。',
			'新增：作为渐进式网络应用程序安装后，提供常用功能的快捷方式。',
			'改善：无障碍（键盘导航）支持。',
			'修复：稀客套餐评级逻辑。',
		],
	},
	{
		version: 'v0.5',
		changes: [
			'新增：首次进入稀客套餐搭配页面时，展示使用教程。',
			'新增：主题切换器支持选择“跟随系统”。',
			'改善：与低版本环境（包括iOS 15以下版本系统上的浏览器和macOS系统上的15以下版本的Safari浏览器）的兼容性。',
			'修复：作为渐进式网络应用程序安装后，导航栏的部分按钮被窗口控件遮挡。',
			'修复：将食谱来源纳入稀客套餐评级维度。',
		],
	},
	{
		version: 'v0.6',
		changes: [
			'新增：普客套餐评级功能。',
			'新增：部分稀客的喜爱料理标签可选择补充显示对应点单描述中的关键词以供参考。',
		],
	},
	{
		version: 'v0.7',
		changes: ['新增：设置页面。', '修复：顾客套餐评级逻辑。'],
	},
	{
		version: 'v0.8',
		changes: [
			'新增：稀客羁绊奖励数据及其展示界面。',
			'修复：顾客套餐评级逻辑。',
		],
	},
	{
		version: 'v0.9',
		changes: [
			'新增：稀客套餐评级支持“黑暗物质”。',
			'新增：稀客符卡效果数据及其展示界面。',
			'新增：稀客、米斯蒂娅的角色和衣服立绘。',
			'新增：部分场景下支持临时唤起新窗口查看料理、酒水或食材详情。',
			'新增：部分操作支持震动反馈。',
			'修复：动态计算已保存的顾客套餐的评级。',
			'修复：顾客套餐评级逻辑。',
		],
	},
	{
		version: 'v1.0',
		changes: ['新增：食材“铃仙”、“噗噗哟果”和“强效辣椒素”。'],
	},
	{ version: 'v1.1', changes: ['新增：厨具页面。'] },
	{
		version: 'v1.2',
		changes: [
			'新增：摆件和衣服页面。',
			'新增：支持同时导出稀客和普客的套餐搭配数据。',
			'新增：料理和食材页面中的料理和食材标签将依照已设置的“流行喜爱”或“流行厌恶”趋势而动态调整。',
			'修复：料理页面的部分料理未显示“大份”标签。',
			'修复：额外食材评分逻辑。',
		],
	},
	{
		version: 'v1.3',
		changes: [
			'新增：伙伴和货币页面。',
			'新增：支持调整已保存的套餐搭配数据中的套餐顺序。',
			'修复：额外食材评分逻辑。',
		],
	},
	{
		version: 'v1.4',
		changes: [
			'新增：支持设置全局的“明星店”效果。',
			'修复：顾客套餐评级逻辑。',
		],
	},
	{
		version: 'v1.5',
		changes: [
			'新增：更新数据至游戏版本4.2.0。',
			'改善：交互体验和视觉效果。',
		],
	},
	{ version: 'v1.6', changes: ['新增：支持云备份套餐搭配数据。'] },
	{
		version: 'v1.7',
		changes: [
			'新增：支持跨标签页同步状态（如：全局设置、套餐搭配数据等）。',
			'改善：料理和酒水表格的部分状态（如：显示条目、最大行数等）不再区分页面。',
			'改善：高分辨率或宽屏显示器下页面的最大宽度。',
			'修复：顾客套餐评级逻辑。',
		],
	},
	{ version: 'v1.8', changes: ['新增：稀客预算超支容忍度数据。'] },
	{
		version: 'v1.9',
		changes: ['新增：支持设置料理和酒水表格中特定项目的可见性。'],
	},
	{
		version: 'v1.10',
		changes: ['新增：食材页面的详情弹出框中支持查看包含此食材的料理。'],
	},
	{ version: 'v1.11', changes: ['新增：更新数据至游戏版本4.2.1。'] },
	{
		version: 'v1.12',
		changes: [
			'新增：支持隐藏特定数据集。',
			'新增：数据集加入MetaMystia模组附加内容。',
			'新增：支持以“画中画”模式查看已保存的套餐搭配数据。',
		],
	},
	{ version: 'v1.13', changes: ['新增：更新法律声明。'] },
	{ version: 'v1.14', changes: ['新增：更新法律声明。'] },
	{
		version: 'v1.15',
		changes: [
			'新增：支持自动推荐稀客套餐搭配。',
			'新增：支持按地区筛选料理、酒水和食材。',
		],
	},
	{ version: 'v1.16', changes: ['新增：更新数据至游戏版本4.4.0。'] },
	{
		version: 'v2.0',
		changes: [
			'新增：账号系统，支持注册、登录、密码修改、会话管理和账号注销。',
			'新增：云备份套餐搭配数据，支持多设备同步。',
			'新增：SSO单点登录，支持外部应用获取用户授权，支持用户自主撤销已授权的SSO外部应用。',
			'新增：更新法律声明。',
		],
	},
	{ version: 'v2.1', changes: ['新增：全站顶部通知功能。'] },
	{
		version: 'v2.2',
		changes: [
			'新增：支持设置账号昵称。',
			'新增：支持修改账号用户名。',
			'新增：更新法律声明。',
		],
	},
	{ version: 'v2.3', changes: ['新增：支持通行密钥创建和登录账号。'] },
	{
		version: 'v2.4',
		changes: [
			'新增：支持全局Spotlight搜索，快速查找数据、设置或应用筛选。',
		],
	},
	{
		version: 'v2.5',
		changes: [
			'新增：稀客页支持营业预设，可集中查看多个稀客的已保存套餐或自动推荐套餐。',
		],
	},
	{
		version: 'v2.6',
		changes: [
			'新增：支持游戏Mod通过本地WSS桥接使用稀客套餐自动推荐算法并获取推荐结果。',
			'新增：资料页和全局Spotlight搜索支持分别按“内容归属”和“可获取于”筛选。',
		],
	},
	{ version: 'v2.7', changes: ['新增：料理支持多套食谱。'] },
	{
		version: 'v2.8',
		changes: [
			'新增：顾客、料理等资料使用独立标识，以支持同名内容。',
			'新增：浅色和深色主题支持多种配色方案。',
			'修复：顾客套餐评级逻辑。',
		],
	},
	{
		version: 'v2.9',
		changes: [
			'新增：自动推荐支持“少料易做”“容易获取”“低价优先”和“高价优先”四种推荐策略。',
			'改善：“猜您想要”会在保留最优结果的同时，尽量提供不同的料理和酒水搭配，并支持查看可替换酒水。',
			'改善：优化移动端料理和酒水表格的布局和操作体验。',
		],
	},
	{
		version: 'v2.10',
		changes: ['新增：道具、唱片、垂钓收藏和徽章查询页面。'],
	},
	{
		version: 'v3.0',
		changes: [
			'新增：全站支持简体中文、繁体中文、英语、日语和韩语五种语言。',
			'改善：资料页的分区标题，区分游戏本体与模组内容。',
		],
	},
	{
		version: 'v3.1',
		changes: ['新增：世界地图页面，可查看地点、资源和角色位置。'],
	},
	{
		version: 'v3.2',
		changes: [
			'新增：地图钓鱼点可查看普通的钓鱼竿、超级钓鱼竿的产出，以及该地区的垂钓收藏。',
			'改善：地图支持滚轮缩放、按住拖动平移、macOS触控板捏合缩放与双指平移。',
		],
	},
	{
		version: 'v3.3',
		changes: ['改善：移除旧版匿名云备份和备份码导入功能。'],
	},
	{
		version: 'v3.4',
		changes: [
			'新增：稀客详情支持按料理和酒水标签查看点单文案。',
			'新增：地图商人详情新增商品的出售概率、数量范围与价格倍率。',
		],
	},
	{
		version: 'v3.5',
		changes: [
			'新增：本设备保存的顾客套餐、营业预设和偏好设置等数据现在与当前账号或访客状态绑定，不同账号之间的数据不会混用。',
			{
				...BILIBILI_AUTHOR_LINK,
				prefix: '改善：更新“夜雀服”和“雀酒屋工作装”的图标；图标为非官方自绘。作者：',
				suffix: '（哔哩哔哩）。',
			},
		],
	},
	{
		version: 'v3.6',
		changes: [
			'新增：账号支持邮箱验证，验证完成后可使用该邮箱登录。',
			'新增：账号支持在完成邮箱验证后，通过该邮箱找回密码。',
		],
	},
] as const satisfies Array<{
	changes: TChangelogChange[];
	version: `v${string}`;
}>;
/* eslint-enable sort-keys */

export default function ChangeLog() {
	const { locale, t } = useI18n(aboutMessages);
	const { t: tAppShell } = useI18n(appShellMessages);

	const localizedChangelog =
		locale === 'zh-CN' ? undefined : CHANGELOG_LOCALIZED[locale];

	return (
		<section>
			<Heading
				isFirst
				subTitle={
					<>
						{t('about.changelog.subTitle.prefix')}
						<Link
							isExternal
							showAnchorIcon
							href={`${links.github.href}/commits`}
							title={t('about.changelog.commitsTitle', {
								source: tAppShell('appShell.links.github'),
							})}
							onPress={() => {
								trackEvent(
									trackEvent.category.click,
									'global.link.open',
									'changeLog:gitHub'
								);
							}}
							className="rounded-small"
						>
							{t('about.changelog.commitsLink')}
						</Link>
						{t('about.changelog.subTitle.suffix')}
					</>
				}
			>
				{t('about.changelog.title')}
			</Heading>
			{changelog
				.toReversed()
				.map(({ changes, version }, versionIndex) => {
					const localizedChanges =
						localizedChangelog?.[version] ?? changes;
					return (
						<Fragment key={versionIndex}>
							<Heading as="h2" isFirst={versionIndex === 0}>
								{version}
							</Heading>
							<ul className="text-cjk-flow list-inside list-decimal space-y-2">
								{localizedChanges.map((change, changeIndex) => (
									<li key={changeIndex}>
										{renderChangelogChange(change)}
									</li>
								))}
							</ul>
						</Fragment>
					);
				})}
		</section>
	);
}
