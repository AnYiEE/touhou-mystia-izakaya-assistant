'use client';

import {
	faArrowRight,
	faMagnifyingGlass,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { cn } from '@heroui/theme';
import { useProgress } from 'react-transition-progress';

import { useDesignPreferences } from '@/design/preferences/DesignPreferencesContext';
import Button from '@/design/ui/components/button';
import Link from '@/design/ui/components/link';

import { trackEvent } from '@/features/analytics/client/trackEvent';
import { MOBILE_QUERY_NAV_GROUPS } from '@/features/appShell/client/components/navbar/navigationItems';
import {
	APP_SHELL_NAV_LABEL_KEYS,
	appShellMessages,
} from '@/features/appShell/client/messages';
import { showProgress } from '@/features/appShell/client/progress';
import {
	getClothesTachiePath,
	getSpecialGuestTachiePath,
} from '@/features/catalog/presentation/tachiePaths';
import Sprite from '@/features/catalog/shared/client/components/Sprite';
import Tachie from '@/features/catalog/shared/client/components/Tachie';
import { openGlobalSearch } from '@/features/globalSearch/client/commands';
import { globalSearchMessages } from '@/features/globalSearch/client/messages';
import { mapsMessages } from '@/features/maps/client/messages';
import { getWorldMapImageUrl } from '@/features/maps/client/model/assets';
import { useVibrate } from '@/features/preferences/client/useVibrate';

import { checkIsApplePlatform } from '@/infrastructure/browser/capabilities/platform';

import { isChineseLocale } from '@/shared/i18n/locale';
import { type TLocalizedMessageTable } from '@/shared/i18n/messages';
import { useI18n } from '@/shared/i18n/useI18n';
import { useHydrated } from '@/shared/react/useHydrated';
import { siteMessages } from '@/shared/site/messages';

import HomeCommunityLinks from './HomeCommunityLinks';
import LegacyHome from './LegacyHome';

const homeMessages = {
	en: {
		'/maps': 'Find gathering spots, merchants, and facilities',
		'/normal-guests': 'Build and save meal pairings',
		'/special-guests': 'Look up guests and get meal suggestions',
		catalog: 'Encyclopedia',
		search: 'Search for guests, foods, or beverages…',
	},
	ja: {
		'/maps': '採取ポイントや商人、施設を探す',
		'/normal-guests': 'セットメニューを組んで保存',
		'/special-guests': 'レア客の情報とおすすめのセットメニュー',
		catalog: '図鑑',
		search: 'お客さん、料理、飲み物などを検索…',
	},
	ko: {
		'/maps': '채집 지점, 상인, 시설 찾기',
		'/normal-guests': '세트 메뉴 구성 및 저장',
		'/special-guests': '손님 정보와 추천 세트 메뉴 보기',
		catalog: '도감',
		search: '손님, 요리, 음료 검색…',
	},
	'zh-CN': {
		'/maps': '查采集点、商人和设施',
		'/normal-guests': '搭配并保存套餐',
		'/special-guests': '查稀客资料，找推荐套餐',
		catalog: '图鉴查询',
		search: '搜索顾客、料理或酒水…',
	},
	'zh-TW': {
		'/maps': '查採集點、商人和設施',
		'/normal-guests': '搭配並儲存套餐',
		'/special-guests': '查稀客資料，找推薦套餐',
		catalog: '圖鑑查詢',
		search: '搜尋顧客、料理或酒水…',
	},
} as const satisfies TLocalizedMessageTable;

const HOME_CAST = [28, 1, 10, 7, -1, 2, 3, 0, 9] as const;
const MAIN_LINKS = ['/special-guests', '/normal-guests', '/maps'] as const;
const QUERY_ITEMS = MOBILE_QUERY_NAV_GROUPS.flatMap(({ items }) => items);

const HOME_BUTTON_SURFACE =
	'rounded-large border border-default-300/60 text-foreground shadow-small dark:text-foreground';

const MAIN_LINK_COLORS = {
	'/maps':
		'border-white/15 from-[#38354a] to-[#52516a] text-[#fff6e5] dark:from-[#343446] dark:to-[#494963] dark:text-[#fff6e5] [.green_&]:from-[#30443b] [.green_&]:to-[#4b6054] [.izakaya_&]:from-[#483331] [.izakaya_&]:to-[#684935] [.pink_&]:from-[#4a3848] [.pink_&]:to-[#695067]',
	'/normal-guests':
		'from-[#eaf0fa] to-[#c6d4eb] dark:from-[#303b4b] dark:to-[#485975] [.green_&]:from-[#e4eaf5] [.green_&]:to-[#c3cfdf] [.pink_&]:from-[#efe9f8] [.pink_&]:to-[#d6c8e7]',
	'/special-guests':
		'from-[#fbe8d9] to-[#ecc2a6] dark:from-[#48353b] dark:to-[#6a4650] [.green_&]:from-[#e6edce] [.green_&]:to-[#c5d7a9] [.pink_&]:from-[#fbe4e8] [.pink_&]:to-[#efbdcb]',
} as const;

function DesktopHome() {
	const { locale, t } = useI18n(appShellMessages);
	const { t: tSite } = useI18n(siteMessages);

	const isChinese = isChineseLocale(locale);
	const isEnglish = locale === 'en';

	const { t: tHome } = useI18n(homeMessages);
	const { t: tSearch } = useI18n(globalSearchMessages);
	const { t: tMaps } = useI18n(mapsMessages);
	const { isHighAppearance } = useDesignPreferences();
	const surface = isHighAppearance
		? 'bg-content1/75 dark:bg-content2/75'
		: 'bg-content1 dark:bg-content2';
	const startProgress = useProgress();
	const vibrate = useVibrate();
	const isHydrated = useHydrated();
	const mapPreview = isHydrated ? getWorldMapImageUrl(true) : null;
	const handleNavigate = (href: string) => {
		vibrate();
		trackEvent(
			trackEvent.category.click,
			'global.link.open',
			`index:${href}`
		);
		showProgress(startProgress);
	};

	return (
		<div className="row-start-1 mx-auto hidden min-h-main-content w-full max-w-[65rem] flex-col pb-4 pt-[clamp(0rem,calc(12vh-5rem),1.75rem)] md:flex">
			<h1 className="sr-only">{tSite('site.shortName')}</h1>
			<div className="relative mx-auto w-full max-w-[50rem]">
				<div
					aria-hidden
					className="pointer-events-none absolute inset-x-0 top-0 h-3/4 select-none text-primary-600/70"
				>
					<span className="absolute left-[-4%] top-[55%] hidden text-2xl lg:block">
						♪
					</span>
					<span className="absolute left-[11%] top-[24%] text-lg">
						✦
					</span>
					<span className="absolute left-[24%] top-[8%] text-sm">
						✦
					</span>
					<span className="absolute right-[14%] top-[14%] text-xl">
						♪
					</span>
					<span className="absolute right-[-3%] top-[44%] hidden text-2xl lg:block">
						✦
					</span>
				</div>
				<div
					aria-hidden
					className="pointer-events-none flex h-[min(25vw,clamp(6rem,calc(37vh-7.75rem),14rem))] items-end justify-center overflow-hidden"
				>
					{HOME_CAST.map((id, index) => {
						const distance = Math.abs(
							index - Math.floor(HOME_CAST.length / 2)
						);
						return (
							<Tachie
								disableAnimation
								key={id}
								alt=""
								aria-hidden
								src={
									id === -1
										? getClothesTachiePath(id)
										: getSpecialGuestTachiePath(id)
								}
								className={cn(
									'-mx-[1.5%] -mb-[4.75%] w-auto shrink-0 rounded-none drop-shadow-[0_0_5px_rgba(255,255,255,0.5)] dark:drop-shadow-none',
									[
										'z-30 h-[114%]',
										'z-20 h-[96%]',
										'z-10 h-[89%]',
										'h-[78%]',
										'h-[68%]',
									][distance]
								)}
							/>
						);
					})}
				</div>
				<Button
					fullWidth
					aria-haspopup="dialog"
					aria-label={tSearch('spotlight.input.searchAria')}
					variant="flat"
					className={cn(
						HOME_BUTTON_SURFACE,
						surface,
						'relative z-30 h-[clamp(3.5rem,7.78vh,4.25rem)] justify-start gap-4 border-primary/50 px-5 text-lg font-normal text-foreground-700 shadow-medium dark:text-foreground-700'
					)}
					onPress={() => {
						vibrate();
						trackEvent(
							trackEvent.category.click,
							'global.search.open',
							'index'
						);
						openGlobalSearch();
					}}
				>
					<FontAwesomeIcon
						icon={faMagnifyingGlass}
						className="shrink-0 text-primary-600"
					/>
					<span className="truncate">{tHome('search')}</span>
					<kbd className="ml-auto rounded-small border border-default-300/70 bg-content2/65 px-2.5 py-1 text-small">
						{isHydrated && checkIsApplePlatform()
							? '⌘ K'
							: 'Ctrl K'}
					</kbd>
				</Button>
			</div>
			<div className="mt-[clamp(1.5rem,4vh,2.25rem)] grid grid-cols-3 gap-3 lg:gap-4">
				{MAIN_LINKS.map((href) => (
					<Button
						key={href}
						as={Link}
						animationUnderline={false}
						href={href}
						role="link"
						variant="flat"
						onPress={() => {
							handleNavigate(href);
						}}
						className={cn(
							HOME_BUTTON_SURFACE,
							'relative isolate h-auto min-h-[clamp(6rem,calc(21vh-3.4rem),8rem)] min-w-0 justify-start overflow-hidden whitespace-normal bg-gradient-to-br px-0 py-3 text-left [--home-card-art-width:42%] max-lg:items-start lg:px-5',
							MAIN_LINK_COLORS[href]
						)}
					>
						<span className="relative z-10 grid w-full min-w-0 grid-cols-[minmax(0,1fr)_var(--home-card-art-width)] gap-y-1.5 lg:w-auto lg:max-w-[62%] lg:grid-cols-1">
							<span
								className={cn(
									'col-span-full flex items-center gap-2 whitespace-nowrap px-3.5 text-lg font-semibold leading-tight lg:gap-2.5 lg:px-0 lg:text-xl',
									isChinese && 'text-xl lg:text-2xl'
								)}
							>
								{href === '/maps'
									? tMaps('maps.world.title')
									: t(APP_SHELL_NAV_LABEL_KEYS[href])}
								<span aria-hidden className="shrink-0 text-sm">
									<FontAwesomeIcon icon={faArrowRight} />
								</span>
							</span>
							<span
								className={cn(
									'pl-3.5 pr-1 text-small font-normal leading-snug opacity-80 lg:px-0',
									!isChinese && 'min-h-[2.75em]'
								)}
							>
								{tHome(href)}
							</span>
						</span>
						<span
							aria-hidden
							className="pointer-events-none absolute inset-y-0 right-0 flex w-[var(--home-card-art-width)] items-center justify-center overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_40%)] lg:w-[44%] lg:[mask-image:none]"
						>
							{href === '/special-guests' ? (
								<Tachie
									disableAnimation
									alt=""
									aria-hidden
									src={getSpecialGuestTachiePath(7)}
									className="h-[120%] w-auto translate-x-[7%] translate-y-[12%] rotate-6 rounded-none max-lg:max-w-none max-lg:shrink-0 lg:h-[155%] lg:translate-y-[20%]"
								/>
							) : href === '/normal-guests' ? (
								<Tachie
									disableAnimation
									alt=""
									aria-hidden
									src={getClothesTachiePath(-2)}
									className="h-[120%] w-auto translate-x-[7%] translate-y-[12%] rounded-none max-lg:max-w-none max-lg:shrink-0 lg:h-[155%] lg:translate-y-[20%]"
								/>
							) : (
								<span
									className="h-full w-full bg-cover bg-center bg-no-repeat opacity-80 mix-blend-screen lg:scale-[1.5] lg:[mask-image:linear-gradient(to_right,transparent_24%,black_56%)]"
									style={
										mapPreview === null
											? undefined
											: {
													backgroundImage: `url(${mapPreview})`,
												}
									}
								/>
							)}
						</span>
					</Button>
				))}
			</div>
			<section className="mt-[clamp(1rem,calc(10vh-3.5rem),2rem)]">
				<div className="mb-2.5 flex items-center gap-3">
					<h2 className="shrink-0 text-lg font-semibold">
						{tHome('catalog')}
					</h2>
					<span aria-hidden className="h-px grow bg-divider" />
					<div className="flex items-center gap-1">
						<HomeCommunityLinks isCompact />
					</div>
				</div>
				<div className="grid grid-cols-4 gap-3 lg:grid-cols-6">
					{QUERY_ITEMS.map(({ href, sprite, spriteRecordId }) => (
						<Button
							key={href}
							as={Link}
							href={href}
							role="link"
							animationUnderline={false}
							variant="flat"
							onPress={() => {
								handleNavigate(href);
							}}
							className={cn(
								HOME_BUTTON_SURFACE,
								surface,
								'h-auto min-h-14 min-w-0 justify-start gap-2.5 whitespace-normal px-3 py-2 text-left text-small font-medium',
								isEnglish && 'gap-2'
							)}
						>
							<Sprite
								aria-hidden
								target={sprite}
								recordId={spriteRecordId}
								title=""
								size={2}
								className={cn(
									'shrink-0',
									href === '/partners' && 'rounded-full'
								)}
							/>
							<span className="min-w-0 leading-tight">
								{t(APP_SHELL_NAV_LABEL_KEYS[href])}
							</span>
						</Button>
					))}
				</div>
			</section>
		</div>
	);
}

export default function Home() {
	return (
		<>
			<LegacyHome />
			<DesktopHome />
		</>
	);
}
