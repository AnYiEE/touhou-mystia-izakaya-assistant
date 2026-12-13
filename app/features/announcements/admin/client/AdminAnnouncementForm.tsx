'use client';

import {
	faBullhorn,
	faClockRotateLeft,
	faEye,
	faFileArchive,
	faLanguage,
	faMagnifyingGlass,
	faRotate,
	faSave,
	faShieldHalved,
	faUsers,
	faXmark,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Autocomplete, AutocompleteItem } from '@heroui/autocomplete';
import { Textarea } from '@heroui/input';
import { Select, SelectItem } from '@heroui/select';
import { cn } from '@heroui/theme';
import { useRouter } from 'next/navigation';
import {
	type Key,
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
} from 'react';

import { useDesignPreferences } from '@/design/preferences/DesignPreferencesContext';
import Button from '@/design/ui/components/button';
import Switch from '@/design/ui/components/switch';

import {
	type TAnnouncementAudience,
	type TAnnouncementLevel,
	type TAnnouncementVersionAction,
} from '@/domain/announcements/contracts';

import { accountStore } from '@/features/account/client/state/accountStore';
import type {
	IAccountUserProfile,
	IAdminMeData,
} from '@/features/account/contracts';
import {
	fetchAdminMe,
	getAdminUsersByIds,
	listAdminUsers,
} from '@/features/admin/client/api';
import { AdminConfirmButton } from '@/features/admin/client/components/confirmation';
import {
	AdminAuthRequiredState,
	AdminEmptyState,
	AdminLoadingState,
	AdminMessage,
} from '@/features/admin/client/components/feedback';
import {
	ADMIN_LIST_DEBOUNCE_MS,
	AdminInputIcon,
	adminTextareaClassNames,
} from '@/features/admin/client/components/filters';
import { AdminInput } from '@/features/admin/client/components/forms';
import {
	AdminMetric,
	AdminMetricPanel,
	AdminPanel,
	AdminPanelTitle,
} from '@/features/admin/client/components/panels';
import {
	AdminHeader,
	AdminHeaderActionButton,
	AdminShell,
} from '@/features/admin/client/components/shell';
import { AdminBadge } from '@/features/admin/client/components/statusBadges';
import {
	AdminTable,
	AdminTableCell,
	AdminTableHeadCell,
	AdminTableHeader,
	AdminTableHeaderRow,
	AdminTableRow,
} from '@/features/admin/client/components/table';
import {
	clearAdminSession,
	isAdminSessionInvalidResult,
} from '@/features/admin/client/session';
import type { TAdminApiResult } from '@/features/admin/contracts';
import {
	ADMIN_MESSAGE_MAP,
	ADMIN_STATUS_LABEL_MAP,
} from '@/features/admin/copy';
import { trackEvent } from '@/features/analytics/client/trackEvent';
import {
	ANNOUNCEMENT_ACTION_ATTRIBUTE,
	ANNOUNCEMENT_OPEN_DONATION_ACTION,
} from '@/features/announcements/actions';
import type { IAdminAnnouncementFormInitialData } from '@/features/announcements/admin/contracts';
import {
	ADMIN_ANNOUNCEMENT_MESSAGE_MAP,
	ANNOUNCEMENT_LEVEL_LABEL_MAP,
} from '@/features/announcements/admin/copy';
import { AnnouncementHtml } from '@/features/announcements/client/components/AnnouncementHtml';
import { ANNOUNCEMENT_LEVEL_PRESENTATION } from '@/features/announcements/client/presentation';
import {
	type IAdminAnnouncementBody,
	type IAdminAnnouncementPreviewData,
	type IAdminAnnouncementProfile,
	type IAdminAnnouncementVersionListData,
	type TAnnouncementTranslations,
} from '@/features/announcements/contracts';
import {
	MAX_ANNOUNCEMENT_HTML_LENGTH,
	MAX_ANNOUNCEMENT_TITLE_LENGTH,
} from '@/features/announcements/limits';

import {
	DEFAULT_LOCALE,
	SUPPORTED_LOCALES,
	type TLocale,
	isLocale,
} from '@/shared/i18n/locale';
import { checkOrderedArrayEqual } from '@/shared/utilities/collections/check';

import {
	archiveAnnouncement,
	createAnnouncement,
	getAdminAnnouncement,
	listAnnouncementVersions,
	previewAnnouncement,
	restoreAnnouncement,
	updateAnnouncement,
} from './api';
import { AdminAnnouncementStatusBadge } from './statusBadges';

const emptyBody =
	'<p>您好，{{user.display_name}}！欢迎使用{{site.shortName}}。</p>';

interface ITargetUserOption {
	id: string;
	nickname: string | null;
	username: string | null;
}

const LEVEL_OPTIONS = [
	{ key: 'info', label: ANNOUNCEMENT_LEVEL_LABEL_MAP.info },
	{ key: 'success', label: ANNOUNCEMENT_LEVEL_LABEL_MAP.success },
	{ key: 'warning', label: ANNOUNCEMENT_LEVEL_LABEL_MAP.warning },
	{ key: 'danger', label: ANNOUNCEMENT_LEVEL_LABEL_MAP.danger },
	{ key: 'critical', label: ANNOUNCEMENT_LEVEL_LABEL_MAP.critical },
] as const satisfies Array<{ key: TAnnouncementLevel; label: string }>;

const LOCALE_LABEL_MAP = {
	en: 'English',
	ja: '日本語',
	ko: '한국어',
	'zh-CN': '简体中文',
	'zh-TW': '繁體中文',
} as const satisfies Record<TLocale, string>;

const TRANSLATION_LOCALES = SUPPORTED_LOCALES.filter(
	(locale) => locale !== DEFAULT_LOCALE
);

function createAnnouncementSelectClassNames(
	baseClassName: string,
	isHighAppearance: boolean
) {
	return {
		base: baseClassName,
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
		trigger: cn(
			'h-10 min-h-10 transition-background motion-reduce:transition-none',
			{
				'backdrop-blur': isHighAppearance,
				'bg-default/40 data-[hover=true]:bg-default-400/40': true,
			}
		),
	};
}

function getSingleSelectionKey(keys: 'all' | Set<Key>) {
	if (keys === 'all') {
		return null;
	}

	const { value } = keys.values().next();

	return typeof value === 'string' ? value : null;
}

function AdminAnnouncementUserPreview({
	dismissible,
	level,
	onPreviewLocaleChange,
	preview,
	previewLocale,
}: {
	dismissible: boolean;
	level: TAnnouncementLevel;
	onPreviewLocaleChange: (locale: TLocale) => void;
	preview: IAdminAnnouncementPreviewData | null;
	previewLocale: TLocale;
}) {
	const { isHighAppearance } = useDesignPreferences();

	if (preview === null) {
		return null;
	}

	const levelMeta = ANNOUNCEMENT_LEVEL_PRESENTATION[level];
	const previewLocaleSelectClassNames = createAnnouncementSelectClassNames(
		'w-36',
		isHighAppearance
	);

	return (
		<div className="space-y-2">
			<div className="flex flex-wrap items-center gap-2">
				<span className="text-tiny leading-5 text-foreground-500">
					用户视角预览
				</span>
				<Select
					disallowEmptySelection
					aria-label="选择预览语言"
					classNames={previewLocaleSelectClassNames}
					selectedKeys={new Set([previewLocale])}
					selectionMode="single"
					size="sm"
					variant="flat"
					onSelectionChange={(keys) => {
						const key = getSingleSelectionKey(keys);
						if (key !== null && isLocale(key)) {
							onPreviewLocaleChange(key);
						}
					}}
				>
					{SUPPORTED_LOCALES.map((locale) => (
						<SelectItem
							key={locale}
							textValue={LOCALE_LABEL_MAP[locale]}
						>
							{LOCALE_LABEL_MAP[locale]}
						</SelectItem>
					))}
				</Select>
			</div>
			{preview.is_visible ? (
				<section
					aria-label="站点通知预览"
					role="region"
					className={cn(
						'relative overflow-hidden transition-colors duration-300 motion-reduce:transition-none',
						levelMeta.rootClassName,
						isHighAppearance &&
							'backdrop-saturate-125 backdrop-blur-sm'
					)}
				>
					<span
						aria-hidden
						className="pointer-events-none absolute inset-0 z-0"
					>
						<span
							className={cn(
								'announcement-flowing-background absolute inset-0',
								levelMeta.backgroundClassName
							)}
						/>
					</span>
					<div
						className={cn(
							'relative z-10 mx-auto flex max-w-7xl items-center gap-2.5 py-1.5 pl-6 pr-4 sm:pr-6 md:pl-10 3xl:max-w-screen-2xl 4xl:max-w-screen-3xl',
							levelMeta.contentClassName
						)}
					>
						<span
							className={cn(
								'inline-flex h-5 w-5 shrink-0 items-center justify-center',
								levelMeta.iconClassName
							)}
						>
							<FontAwesomeIcon
								icon={levelMeta.icon}
								className="w-3"
							/>
						</span>
						<div className="min-w-0 flex-1 overflow-hidden">
							<AnnouncementHtml html={preview.html} />
						</div>
						{dismissible ? (
							<Button
								isIconOnly
								aria-label="关闭站点通知"
								className={cn(
									'h-7 min-h-7 w-7 min-w-7 shrink-0',
									levelMeta.buttonClassName
								)}
								radius="sm"
								size="sm"
								variant="light"
							>
								<FontAwesomeIcon
									icon={faXmark}
									className="w-3.5"
								/>
							</Button>
						) : (
							<span aria-hidden className="h-7 w-7 shrink-0" />
						)}
					</div>
				</section>
			) : (
				<div className="rounded-small border border-default-200/80 bg-default-50 px-3 py-2 text-small text-foreground-500">
					{LOCALE_LABEL_MAP[preview.locale]}下不展示该通知
				</div>
			)}
		</div>
	);
}

const AUDIENCE_OPTIONS = [
	{ key: 'all', label: '全部用户' },
	{ key: 'anonymous', label: '未登录用户' },
	{ key: 'authenticated', label: '已登录用户' },
	{ key: 'targeted', label: '指定用户' },
] as const satisfies Array<{ key: TAnnouncementAudience; label: string }>;

const VERSION_ACTION_LABEL_MAP = {
	archive: '归档',
	create: '创建',
	disable: '停用',
	enable: '启用',
	restore: '恢复',
	update: '更新',
} as const satisfies Record<TAnnouncementVersionAction, string>;

const CHANGED_FIELD_LABEL_MAP: Partial<
	Record<keyof IAdminAnnouncementProfile, string>
> = {
	audience: '受众',
	computed_status: '状态',
	deleted_at: '归档时间',
	dismissible: '允许关闭',
	enabled: '启用',
	ends_at: '结束时间',
	html: 'HTML内容',
	id: 'ID',
	level: '等级',
	locales: '目标语言',
	priority: '优先级',
	revision: '版本',
	starts_at: '开始时间',
	target_user_ids: '指定用户',
	title: '标题',
	translations: '翻译内容',
	updated_at: '更新时间',
};

function createLocalDateTimeValue(timestamp: number | null) {
	if (timestamp === null) {
		return '';
	}

	const date = new Date(timestamp);
	const offsetDate = new Date(
		date.getTime() - date.getTimezoneOffset() * 60000
	);

	return offsetDate.toISOString().slice(0, 16);
}

function parseLocalDateTimeValue(value: string) {
	const trimmed = value.trim();
	if (trimmed.length === 0) {
		return null;
	}

	const timestamp = new Date(trimmed).getTime();

	return Number.isFinite(timestamp) && timestamp >= 0 ? timestamp : undefined;
}

function createDateTimeLabel(timestamp: number | null) {
	return timestamp === null
		? '不限'
		: new Date(timestamp).toLocaleString('zh-CN');
}

function getChangedFieldValue(value: unknown) {
	if (
		Array.isArray(value) &&
		value.every((item): item is string => typeof item === 'string')
	) {
		return value.length === 0 ? '无' : value.join('、');
	}
	if (typeof value === 'string') {
		return value;
	}
	if (typeof value === 'number' || typeof value === 'boolean') {
		return String(value);
	}
	if (value === null) {
		return 'null';
	}

	return JSON.stringify(value);
}

function getChangedFieldLabel(field: string) {
	return (
		CHANGED_FIELD_LABEL_MAP[field as keyof IAdminAnnouncementProfile] ??
		field
	);
}

function createTargetUserFromProfile(
	user: IAccountUserProfile
): ITargetUserOption {
	return { id: user.id, nickname: user.nickname, username: user.username };
}

function checkSameTargetUser(
	left: ITargetUserOption,
	right: ITargetUserOption
) {
	return left.id === right.id;
}

function checkAnnouncementBodyMatchesProfile(
	body: IAdminAnnouncementBody | null,
	announcement: IAdminAnnouncementProfile | null,
	isEditMode: boolean
) {
	if (!isEditMode) {
		return false;
	}

	return (
		body !== null &&
		announcement !== null &&
		body.audience === announcement.audience &&
		body.dismissible === announcement.dismissible &&
		body.enabled === announcement.enabled &&
		body.ends_at === announcement.ends_at &&
		body.html === announcement.html &&
		body.level === announcement.level &&
		body.priority === announcement.priority &&
		body.starts_at === announcement.starts_at &&
		checkOrderedArrayEqual(
			body.target_user_ids,
			announcement.target_user_ids
		) &&
		body.title === announcement.title &&
		checkOrderedArrayEqual(body.locales, announcement.locales) &&
		JSON.stringify(body.translations) ===
			JSON.stringify(announcement.translations)
	);
}

function createOrderedTranslations(
	translations: TAnnouncementTranslations
): TAnnouncementTranslations {
	const ordered: TAnnouncementTranslations = {};
	for (const locale of SUPPORTED_LOCALES) {
		const entry = translations[locale];
		if (entry !== undefined) {
			ordered[locale] = entry;
		}
	}

	return ordered;
}

function createSubmissionTranslations(
	translations: TAnnouncementTranslations
): TAnnouncementTranslations {
	const next: TAnnouncementTranslations = {};
	for (const locale of SUPPORTED_LOCALES) {
		const entry = translations[locale];
		if (entry === undefined) {
			continue;
		}

		const html = entry.html.trim();
		const title = entry.title.trim();
		if (html.length === 0 && title.length === 0) {
			continue;
		}

		next[locale] = { html, title };
	}

	return next;
}

function checkTranslationEntryPartial(
	entry: { html: string; title: string } | undefined
) {
	if (entry === undefined) {
		return false;
	}

	const hasHtml = entry.html.trim().length > 0;
	const hasTitle = entry.title.trim().length > 0;

	return hasHtml !== hasTitle;
}

function checkTranslationsInputValid(translations: TAnnouncementTranslations) {
	for (const locale of SUPPORTED_LOCALES) {
		const entry = translations[locale];
		if (entry === undefined) {
			continue;
		}

		const html = entry.html.trim();
		const title = entry.title.trim();
		if (html.length === 0 && title.length === 0) {
			continue;
		}
		if (html.length === 0 || title.length === 0) {
			return false;
		}
		if (
			title.length > MAX_ANNOUNCEMENT_TITLE_LENGTH ||
			html.length > MAX_ANNOUNCEMENT_HTML_LENGTH
		) {
			return false;
		}
	}

	return true;
}

function createTargetUserOptionsFromIds(ids: string[]): ITargetUserOption[] {
	return ids.map((id) => ({ id, nickname: null, username: null }));
}

function mergeTargetUserProfiles(
	targetUsers: ITargetUserOption[],
	users: IAccountUserProfile[]
) {
	const userById = new Map(users.map((user) => [user.id, user]));
	const nextTargetUsers = targetUsers.map((targetUser) => {
		const user = userById.get(targetUser.id);
		if (
			user === undefined ||
			(user.username === targetUser.username &&
				user.nickname === targetUser.nickname)
		) {
			return targetUser;
		}

		return createTargetUserFromProfile(user);
	});

	return nextTargetUsers.some(
		(targetUser, index) => targetUser !== targetUsers[index]
	)
		? nextTargetUsers
		: targetUsers;
}

function createTargetUserLabel(user: ITargetUserOption) {
	if (user.username === null) {
		return '未知用户';
	}

	return user.nickname === null
		? user.username
		: `${user.username}（${user.nickname}）`;
}

interface IAdminAnnouncementFormProps {
	announcementId?: string;
	initialData: IAdminAnnouncementFormInitialData;
	mode: 'create' | 'edit';
}

type TConfirmAction = 'archive' | null;

export default function AdminAnnouncementForm({
	announcementId,
	initialData,
	mode,
}: IAdminAnnouncementFormProps) {
	const { isHighAppearance } = useDesignPreferences();
	const router = useRouter();
	const requestIdRef = useRef(0);
	const targetUserBackfillRequestIdRef = useRef(0);
	const targetUserSearchRequestIdRef = useRef(0);
	const isEditMode = mode === 'edit';
	const initialAnnouncement = initialData.announcement;
	const [admin, setAdmin] = useState<IAdminMeData | null>(initialData.admin);
	const [announcement, setAnnouncement] =
		useState<IAdminAnnouncementProfile | null>(initialAnnouncement);
	const [audience, setAudience] = useState<TAnnouncementAudience>(
		initialAnnouncement?.audience ?? 'all'
	);
	const [dismissible, setDismissible] = useState(
		initialAnnouncement?.dismissible ?? true
	);
	const [enabled, setEnabled] = useState(
		initialAnnouncement?.enabled ?? true
	);
	const [endsAtInput, setEndsAtInput] = useState(
		createLocalDateTimeValue(initialAnnouncement?.ends_at ?? null)
	);
	const [html, setHtml] = useState(initialAnnouncement?.html ?? emptyBody);
	const [id, setId] = useState(initialAnnouncement?.id ?? '');
	const [confirmAction, setConfirmAction] = useState<TConfirmAction>(null);
	const [isAuthLoading, setIsAuthLoading] = useState(
		initialData.isAuthLoading
	);
	const [isLoading, setIsLoading] = useState(false);
	const [isSaving, setIsSaving] = useState(false);
	const [level, setLevel] = useState<TAnnouncementLevel>(
		initialAnnouncement?.level ?? 'info'
	);
	const [locales, setLocales] = useState<TLocale[]>(
		initialAnnouncement?.locales ?? []
	);
	const [loadError, setLoadError] = useState<string | null>(
		initialData.loadError
	);
	const [message, setMessage] = useState<string | null>(initialData.message);
	const [preview, setPreview] =
		useState<IAdminAnnouncementPreviewData | null>(null);
	const [previewLocale, setPreviewLocale] = useState<TLocale>(DEFAULT_LOCALE);
	const [priority, setPriority] = useState(
		String(initialAnnouncement?.priority ?? 0)
	);
	const [startsAtInput, setStartsAtInput] = useState(
		createLocalDateTimeValue(initialAnnouncement?.starts_at ?? null)
	);
	const [isTargetUsersLoading, setIsTargetUsersLoading] = useState(false);
	const [targetUserOptions, setTargetUserOptions] = useState<
		IAccountUserProfile[]
	>([]);
	const [targetUserQuery, setTargetUserQuery] = useState('');
	const [targetUsers, setTargetUsers] = useState<ITargetUserOption[]>(
		createTargetUserOptionsFromIds(
			initialAnnouncement?.target_user_ids ?? []
		)
	);
	const [title, setTitle] = useState(initialAnnouncement?.title ?? '');
	const [translations, setTranslations] = useState<TAnnouncementTranslations>(
		initialAnnouncement?.translations ?? {}
	);
	const [versions, setVersions] =
		useState<IAdminAnnouncementVersionListData | null>(
			initialData.versions
		);
	const compactSelectClassNames = useMemo(
		() => createAnnouncementSelectClassNames('w-32', isHighAppearance),
		[isHighAppearance]
	);
	const audienceSelectClassNames = useMemo(
		() => createAnnouncementSelectClassNames('w-40', isHighAppearance),
		[isHighAppearance]
	);
	const localeSelectClassNames = useMemo(
		() => createAnnouncementSelectClassNames('w-full', isHighAppearance),
		[isHighAppearance]
	);

	const targetUserAutocompleteClassNames = useMemo(
		() => ({
			base: 'w-full',
			clearButton: cn({
				'data-[hover=true]:bg-default/40': isHighAppearance,
			}),
			listboxWrapper: cn(
				'[&_li]:transition-background motion-reduce:[&_li]:transition-none',
				{ 'data-[hover=true]:[&_li]:!bg-default/40': isHighAppearance }
			),
			popoverContent: cn({
				'bg-content1/70 backdrop-blur-lg': isHighAppearance,
			}),
		}),
		[isHighAppearance]
	);

	const audienceSelectedKeys = useMemo(() => new Set([audience]), [audience]);
	const levelSelectedKeys = useMemo(() => new Set([level]), [level]);
	const localesSelectedKeys = useMemo(() => new Set(locales), [locales]);

	const csrfToken =
		admin?.csrf_token ?? accountStore.shared.adminCsrfToken.get();
	const missingTargetUserIds = useMemo(
		() =>
			targetUsers
				.filter((user) => user.username === null)
				.map((user) => user.id),
		[targetUsers]
	);
	const numericPriority = Number.parseInt(priority, 10);
	const startsAt = parseLocalDateTimeValue(startsAtInput);
	const endsAt = parseLocalDateTimeValue(endsAtInput);
	const canSave =
		admin !== null &&
		title.trim().length > 0 &&
		html.trim().length > 0 &&
		checkTranslationsInputValid(translations) &&
		Number.isSafeInteger(numericPriority) &&
		startsAt !== undefined &&
		endsAt !== undefined &&
		(startsAt === null || endsAt === null || endsAt > startsAt) &&
		(audience !== 'targeted' || targetUsers.length > 0) &&
		(!isEditMode || announcement !== null);

	const formBody = useMemo<IAdminAnnouncementBody | null>(() => {
		if (!canSave) {
			return null;
		}

		return {
			...(isEditMode
				? { id: announcement?.id ?? announcementId ?? id.trim() }
				: id.trim().length > 0
					? { id: id.trim() }
					: {}),
			...(isEditMode && announcement !== null
				? { expected_revision: announcement.revision }
				: {}),
			audience,
			dismissible,
			enabled,
			ends_at: endsAt ?? null,
			html,
			level,
			locales,
			priority: numericPriority,
			starts_at: startsAt ?? null,
			target_user_ids:
				audience === 'targeted'
					? targetUsers.map((user) => user.id)
					: [],
			title: title.trim(),
			translations: createSubmissionTranslations(translations),
		};
	}, [
		announcement,
		announcementId,
		audience,
		canSave,
		dismissible,
		enabled,
		endsAt,
		html,
		id,
		isEditMode,
		level,
		locales,
		numericPriority,
		startsAt,
		targetUsers,
		title,
		translations,
	]);
	const hasFormChanges = !checkAnnouncementBodyMatchesProfile(
		formBody,
		announcement,
		isEditMode
	);

	const applyAnnouncement = useCallback(
		(nextAnnouncement: IAdminAnnouncementProfile) => {
			setAnnouncement(nextAnnouncement);
			setAudience(nextAnnouncement.audience);
			setDismissible(nextAnnouncement.dismissible);
			setEnabled(nextAnnouncement.enabled);
			setEndsAtInput(createLocalDateTimeValue(nextAnnouncement.ends_at));
			setHtml(nextAnnouncement.html);
			setId(nextAnnouncement.id);
			setLevel(nextAnnouncement.level);
			setLocales(nextAnnouncement.locales);
			setPriority(String(nextAnnouncement.priority));
			setStartsAtInput(
				createLocalDateTimeValue(nextAnnouncement.starts_at)
			);
			setTargetUsers(
				createTargetUserOptionsFromIds(nextAnnouncement.target_user_ids)
			);
			setTitle(nextAnnouncement.title);
			setTranslations(nextAnnouncement.translations);
		},
		[]
	);

	const handleActionError = useCallback(
		(result: Extract<TAdminApiResult, { status: 'error' }>) => {
			if (isAdminSessionInvalidResult(result)) {
				clearAdminSession();
				setAdmin(null);
				return;
			}

			setMessage(result.displayMessage);
		},
		[]
	);

	const handleLocalesSelectionChange = useCallback(
		(keys: 'all' | Set<Key>) => {
			const selected: TLocale[] = [];
			if (keys !== 'all') {
				for (const key of keys) {
					if (typeof key === 'string' && isLocale(key)) {
						selected.push(key);
					}
				}
			}

			setLocales(
				SUPPORTED_LOCALES.filter((locale) => selected.includes(locale))
			);
		},
		[]
	);

	const handleTranslationChange = useCallback(
		(locale: TLocale, field: 'html' | 'title', value: string) => {
			setTranslations((current) => {
				const entry = current[locale] ?? { html: '', title: '' };

				return createOrderedTranslations({
					...current,
					[locale]: { ...entry, [field]: value },
				});
			});
		},
		[]
	);

	const refreshVersions = useCallback((nextAnnouncementId: string) => {
		void listAnnouncementVersions(nextAnnouncementId).then((result) => {
			if (result.status === 'error') {
				return;
			}

			setVersions(result.data);
		});
	}, []);

	const refreshAnnouncement = useCallback(() => {
		if (!isEditMode || announcementId === undefined) {
			return;
		}

		requestIdRef.current += 1;
		const requestId = requestIdRef.current;
		setIsLoading(true);
		setLoadError(null);
		setMessage(null);

		void Promise.all([
			getAdminAnnouncement(announcementId),
			listAnnouncementVersions(announcementId),
		])
			.then(([announcementResult, versionsResult]) => {
				if (requestIdRef.current !== requestId) {
					return;
				}
				if (announcementResult.status === 'error') {
					if (isAdminSessionInvalidResult(announcementResult)) {
						clearAdminSession();
						setAdmin(null);
						return;
					}

					setLoadError(announcementResult.displayMessage);
					return;
				}

				setLoadError(null);
				applyAnnouncement(announcementResult.data.announcement);
				if (versionsResult.status === 'ok') {
					setVersions(versionsResult.data);
				}
			})
			.catch((error: unknown) => {
				if (requestIdRef.current !== requestId) {
					return;
				}
				setLoadError(
					Error.isError(error)
						? error.message
						: ADMIN_ANNOUNCEMENT_MESSAGE_MAP.listReadFailed
				);
			})
			.finally(() => {
				if (requestIdRef.current === requestId) {
					setIsLoading(false);
				}
			});
	}, [announcementId, applyAnnouncement, isEditMode]);

	const checkAdmin = useCallback(() => {
		requestIdRef.current += 1;
		const requestId = requestIdRef.current;
		setIsAuthLoading(true);
		setMessage(null);

		void fetchAdminMe()
			.then((result) => {
				if (requestIdRef.current !== requestId) {
					return;
				}
				if (result.status === 'error') {
					if (isAdminSessionInvalidResult(result)) {
						clearAdminSession();
						setAdmin(null);
						return;
					}

					setMessage(result.displayMessage);
					return;
				}

				accountStore.shared.adminCsrfToken.set(result.data.csrf_token);
				setAdmin(result.data);
			})
			.catch((error: unknown) => {
				if (requestIdRef.current !== requestId) {
					return;
				}
				setMessage(
					Error.isError(error)
						? error.message
						: ADMIN_MESSAGE_MAP.adminStateReadFailed
				);
			})
			.finally(() => {
				if (requestIdRef.current === requestId) {
					setIsAuthLoading(false);
				}
			});
	}, []);

	const runPreview = useCallback(
		(locale: TLocale) => {
			if (formBody === null || csrfToken === null) {
				return;
			}

			setIsSaving(true);
			setPreview(null);
			setMessage(null);

			void previewAnnouncement(
				{ ...formBody, preview_locale: locale },
				csrfToken
			)
				.then((result) => {
					if (result.status === 'error') {
						handleActionError(result);
						return;
					}

					setPreview(result.data);
				})
				.catch((error: unknown) => {
					setMessage(
						Error.isError(error)
							? error.message
							: ADMIN_ANNOUNCEMENT_MESSAGE_MAP.previewFailed
					);
				})
				.finally(() => {
					setIsSaving(false);
				});
		},
		[csrfToken, formBody, handleActionError]
	);

	const handlePreview = useCallback(() => {
		trackEvent(trackEvent.category.click, 'admin.announcement.preview');
		runPreview(previewLocale);
	}, [previewLocale, runPreview]);

	const handlePreviewLocaleChange = useCallback(
		(locale: TLocale) => {
			trackEvent(
				trackEvent.category.click,
				'admin.announcement.changePreviewLocale',
				locale
			);
			setPreviewLocale(locale);
			if (preview !== null) {
				runPreview(locale);
			}
		},
		[preview, runPreview]
	);

	const handleSave = useCallback(() => {
		if (formBody === null || csrfToken === null) {
			return;
		}
		if (isEditMode && formBody.id === undefined) {
			setMessage('invalid-object-structure');
			return;
		}
		trackEvent(
			trackEvent.category.click,
			isEditMode
				? 'admin.announcement.save'
				: 'admin.announcement.create',
			formBody.id
		);

		setIsSaving(true);
		setMessage(null);
		setPreview(null);

		const request =
			isEditMode && formBody.id !== undefined
				? updateAnnouncement(formBody.id, formBody, csrfToken)
				: createAnnouncement(formBody, csrfToken);

		void request
			.then((result) => {
				if (result.status === 'error') {
					handleActionError(result);
					return;
				}

				applyAnnouncement(result.data.announcement);
				setMessage(
					isEditMode
						? ADMIN_ANNOUNCEMENT_MESSAGE_MAP.saved
						: ADMIN_ANNOUNCEMENT_MESSAGE_MAP.created
				);
				refreshVersions(result.data.announcement.id);
				if (!isEditMode) {
					router.replace(
						`/admin/announcements/${encodeURIComponent(
							result.data.announcement.id
						)}`
					);
				}
			})
			.catch((error: unknown) => {
				setMessage(
					Error.isError(error)
						? error.message
						: ADMIN_ANNOUNCEMENT_MESSAGE_MAP.saveFailed
				);
			})
			.finally(() => {
				setIsSaving(false);
			});
	}, [
		applyAnnouncement,
		csrfToken,
		formBody,
		handleActionError,
		isEditMode,
		refreshVersions,
		router,
	]);

	const handleArchive = useCallback(() => {
		const targetId = announcement?.id ?? announcementId;
		if (targetId === undefined || csrfToken === null) {
			return;
		}
		trackEvent(
			trackEvent.category.click,
			'admin.announcement.archiveAnnouncement',
			targetId
		);

		setIsSaving(true);
		setMessage(null);
		setConfirmAction(null);

		void archiveAnnouncement(targetId, csrfToken)
			.then((result) => {
				if (result.status === 'error') {
					handleActionError(result);
					return;
				}

				applyAnnouncement(result.data.announcement);
				setMessage(ADMIN_ANNOUNCEMENT_MESSAGE_MAP.archived);
				refreshVersions(result.data.announcement.id);
			})
			.catch((error: unknown) => {
				setMessage(
					Error.isError(error)
						? error.message
						: ADMIN_ANNOUNCEMENT_MESSAGE_MAP.archiveFailed
				);
			})
			.finally(() => {
				setIsSaving(false);
			});
	}, [
		announcement?.id,
		announcementId,
		applyAnnouncement,
		csrfToken,
		handleActionError,
		refreshVersions,
	]);

	const handleRestore = useCallback(() => {
		const targetId = announcement?.id ?? announcementId;
		if (targetId === undefined || csrfToken === null) {
			return;
		}
		trackEvent(
			trackEvent.category.click,
			'admin.announcement.restoreAnnouncement',
			targetId
		);

		setIsSaving(true);
		setMessage(null);

		void restoreAnnouncement(targetId, csrfToken)
			.then((result) => {
				if (result.status === 'error') {
					handleActionError(result);
					return;
				}

				applyAnnouncement(result.data.announcement);
				setMessage(ADMIN_ANNOUNCEMENT_MESSAGE_MAP.restored);
				refreshVersions(result.data.announcement.id);
			})
			.catch((error: unknown) => {
				setMessage(
					Error.isError(error)
						? error.message
						: ADMIN_ANNOUNCEMENT_MESSAGE_MAP.restoreFailed
				);
			})
			.finally(() => {
				setIsSaving(false);
			});
	}, [
		announcement?.id,
		announcementId,
		applyAnnouncement,
		csrfToken,
		handleActionError,
		refreshVersions,
	]);

	const handleTargetUserSelect = useCallback(
		(key: Key | null) => {
			if (typeof key !== 'string') {
				return;
			}

			const selectedUser = targetUserOptions.find(
				(user) => user.id === key
			);
			if (selectedUser === undefined) {
				return;
			}
			trackEvent(
				trackEvent.category.click,
				'admin.announcement.addTargetUser',
				selectedUser.id
			);

			const targetUser = createTargetUserFromProfile(selectedUser);
			setTargetUsers((current) =>
				current.some((user) => checkSameTargetUser(user, targetUser))
					? current
					: [...current, targetUser]
			);
			setTargetUserQuery('');
			setTargetUserOptions([]);
		},
		[targetUserOptions]
	);

	const handleRemoveTargetUser = useCallback((id: string) => {
		trackEvent(
			trackEvent.category.click,
			'admin.announcement.removeTargetUser',
			id
		);
		setTargetUsers((current) => current.filter((user) => user.id !== id));
	}, []);

	useEffect(() => {
		if (admin === null || missingTargetUserIds.length === 0) {
			return;
		}

		const requestId = targetUserBackfillRequestIdRef.current + 1;
		targetUserBackfillRequestIdRef.current = requestId;

		void getAdminUsersByIds(missingTargetUserIds)
			.then((result) => {
				if (targetUserBackfillRequestIdRef.current !== requestId) {
					return;
				}
				if (result.status === 'error') {
					if (isAdminSessionInvalidResult(result)) {
						clearAdminSession();
						setAdmin(null);
						return;
					}

					setMessage(result.displayMessage);
					return;
				}

				setTargetUsers((current) =>
					mergeTargetUserProfiles(current, result.data.users)
				);
			})
			.catch((error: unknown) => {
				if (targetUserBackfillRequestIdRef.current !== requestId) {
					return;
				}

				setMessage(
					Error.isError(error)
						? error.message
						: ADMIN_ANNOUNCEMENT_MESSAGE_MAP.targetUserReadFailed
				);
			});
	}, [admin, missingTargetUserIds]);

	useEffect(
		() => () => {
			requestIdRef.current += 1;
			targetUserBackfillRequestIdRef.current += 1;
			targetUserSearchRequestIdRef.current += 1;
		},
		[]
	);

	useEffect(() => {
		if (audience !== 'targeted') {
			targetUserSearchRequestIdRef.current += 1;
			setIsTargetUsersLoading(false);
			setTargetUserOptions([]);
			setTargetUserQuery('');
			return;
		}

		const query = targetUserQuery.trim();
		if (query.length === 0) {
			targetUserSearchRequestIdRef.current += 1;
			setIsTargetUsersLoading(false);
			setTargetUserOptions([]);
			return;
		}

		const requestId = targetUserSearchRequestIdRef.current + 1;
		targetUserSearchRequestIdRef.current = requestId;
		setIsTargetUsersLoading(true);

		const timeoutId = setTimeout(() => {
			void listAdminUsers({ page: 1, query })
				.then((result) => {
					if (targetUserSearchRequestIdRef.current !== requestId) {
						return;
					}
					if (result.status === 'error') {
						if (isAdminSessionInvalidResult(result)) {
							clearAdminSession();
							setAdmin(null);
							return;
						}

						setMessage(result.displayMessage);
						setTargetUserOptions([]);
						return;
					}

					setTargetUserOptions(
						result.data.users.filter((user) => {
							const targetUser =
								createTargetUserFromProfile(user);

							return !targetUsers.some((current) =>
								checkSameTargetUser(current, targetUser)
							);
						})
					);
				})
				.catch((error: unknown) => {
					if (targetUserSearchRequestIdRef.current !== requestId) {
						return;
					}

					setMessage(
						Error.isError(error)
							? error.message
							: ADMIN_ANNOUNCEMENT_MESSAGE_MAP.userSearchFailed
					);
				})
				.finally(() => {
					if (targetUserSearchRequestIdRef.current === requestId) {
						setIsTargetUsersLoading(false);
					}
				});
		}, ADMIN_LIST_DEBOUNCE_MS);

		return () => {
			clearTimeout(timeoutId);
		};
	}, [audience, targetUserQuery, targetUsers]);

	useEffect(() => {
		if (initialData.admin !== null) {
			accountStore.shared.adminCsrfToken.set(
				initialData.admin.csrf_token
			);
			setIsAuthLoading(false);
			return;
		}

		checkAdmin();
	}, [checkAdmin, initialData.admin]);

	useEffect(() => {
		if (
			admin !== null &&
			isEditMode &&
			!initialData.isAnnouncementServerLoaded
		) {
			refreshAnnouncement();
		}
	}, [
		admin,
		initialData.isAnnouncementServerLoaded,
		isEditMode,
		refreshAnnouncement,
	]);

	if (isAuthLoading) {
		return (
			<AdminLoadingState
				icon={faShieldHalved}
				label={ADMIN_STATUS_LABEL_MAP.sessionReading}
				subtitle={ADMIN_MESSAGE_MAP.adminSessionChecking}
				title="站点通知"
			/>
		);
	}

	if (admin === null) {
		return (
			<AdminAuthRequiredState
				icon={faShieldHalved}
				message={message ?? ADMIN_MESSAGE_MAP.adminSignInRequired}
				title="站点通知"
			/>
		);
	}

	if (loadError !== null && isEditMode && announcement === null) {
		return (
			<AdminShell admin={admin} isNavigationVisible>
				<AdminHeader
					actions={
						<AdminHeaderActionButton
							className="min-w-24"
							icon={faRotate}
							isLoading={isLoading}
							onPress={() => {
								trackEvent(
									trackEvent.category.click,
									'admin.announcement.refreshAnnouncement',
									'loadError'
								);
								refreshAnnouncement();
							}}
						>
							{ADMIN_STATUS_LABEL_MAP.retry}
						</AdminHeaderActionButton>
					}
					backLink={{
						href: '/admin/announcements',
						label: '返回站点通知',
					}}
					breadcrumbs={[
						{ href: '/admin/announcements', label: '站点通知' },
						{ label: '编辑站点通知' },
					]}
					icon={faBullhorn}
					subtitle={loadError}
					title="编辑站点通知"
				/>
			</AdminShell>
		);
	}

	const pageTitle = isEditMode ? '编辑站点通知' : '新建站点通知';
	const statusLabel =
		preview?.computed_status ?? announcement?.computed_status ?? null;
	const isArchived = announcement?.computed_status === 'archived';
	const isConflictMessage =
		message === ADMIN_ANNOUNCEMENT_MESSAGE_MAP.conflictRefresh;
	const hasVersionRows = versions !== null && versions.versions.length > 0;

	return (
		<AdminShell admin={admin} isNavigationVisible>
			<AdminHeader
				actions={
					<>
						{isEditMode && isConflictMessage && (
							<AdminHeaderActionButton
								className="min-w-24"
								color="primary"
								icon={faRotate}
								isLoading={isLoading}
								onPress={() => {
									trackEvent(
										trackEvent.category.click,
										'admin.announcement.refreshAnnouncement',
										'conflict'
									);
									refreshAnnouncement();
								}}
							>
								刷新通知
							</AdminHeaderActionButton>
						)}
						{isEditMode && !isArchived && (
							<AdminConfirmButton
								color="warning"
								confirmAction="archive"
								confirmColor="warning"
								confirmLabel="确认归档"
								icon={faFileArchive}
								isDisabled={csrfToken === null || isSaving}
								isLoading={isSaving}
								openAction={confirmAction}
								onOpenChange={setConfirmAction}
								onConfirm={handleArchive}
							>
								归档
							</AdminConfirmButton>
						)}
						<AdminHeaderActionButton
							icon={faEye}
							isDisabled={formBody === null || csrfToken === null}
							isLoading={isSaving}
							onPress={handlePreview}
						>
							预览
						</AdminHeaderActionButton>
						<AdminHeaderActionButton
							color="primary"
							icon={faSave}
							isDisabled={
								formBody === null ||
								csrfToken === null ||
								!hasFormChanges
							}
							isLoading={isSaving}
							onPress={handleSave}
						>
							保存
						</AdminHeaderActionButton>
						{isEditMode && isArchived && (
							<AdminHeaderActionButton
								color="primary"
								icon={faRotate}
								isDisabled={csrfToken === null || isSaving}
								isLoading={isSaving}
								onPress={handleRestore}
							>
								恢复归档
							</AdminHeaderActionButton>
						)}
					</>
				}
				backLink={{
					href: '/admin/announcements',
					label: '返回站点通知',
				}}
				breadcrumbs={[
					{ href: '/admin/announcements', label: '站点通知' },
					{ label: pageTitle },
				]}
				icon={faBullhorn}
				status={
					statusLabel === null ? (
						<AdminBadge>未保存</AdminBadge>
					) : (
						<AdminAnnouncementStatusBadge status={statusLabel} />
					)
				}
				subtitle={announcement?.id ?? undefined}
				title={pageTitle}
			/>

			{message !== null && <AdminMessage message={message} />}

			<AdminMetricPanel className="sm:grid-cols-3">
				<AdminMetric
					label="版本"
					value={
						announcement === null ? '未保存' : announcement.revision
					}
				/>
				<AdminMetric
					label="开始时间"
					value={
						startsAt === undefined
							? '无效'
							: createDateTimeLabel(startsAt)
					}
				/>
				<AdminMetric
					label="结束时间"
					value={
						endsAt === undefined
							? '无效'
							: createDateTimeLabel(endsAt)
					}
				/>
			</AdminMetricPanel>

			<AdminAnnouncementUserPreview
				dismissible={dismissible}
				level={level}
				onPreviewLocaleChange={handlePreviewLocaleChange}
				preview={preview}
				previewLocale={previewLocale}
			/>

			<div className="grid min-w-0 gap-4">
				<AdminPanel className="space-y-3">
					<AdminPanelTitle className="mb-0" icon={faBullhorn}>
						通知内容
					</AdminPanelTitle>
					<AdminInput
						isDisabled={isEditMode || isSaving}
						label="ID"
						placeholder="留空自动生成"
						startContent={<AdminInputIcon icon={faBullhorn} />}
						value={id}
						onValueChange={setId}
					/>
					<AdminInput
						isDisabled={isSaving}
						label="标题"
						value={title}
						onValueChange={setTitle}
					/>
					<Textarea
						description={`支持常见文字style；站点变量：{{site.name}}、{{site.shortName}}；用户变量：{{user.display_name}}、{{user.nickname}}、{{user.username}}、{{user.id}}；使用 <button type="button" ${ANNOUNCEMENT_ACTION_ATTRIBUTE}="${ANNOUNCEMENT_OPEN_DONATION_ACTION}">…</button> 可打开捐赠弹窗`}
						isDisabled={isSaving}
						label="HTML内容"
						minRows={8}
						value={html}
						classNames={adminTextareaClassNames}
						onValueChange={setHtml}
					/>
					<div className="grid gap-3 md:grid-cols-2">
						<div className="flex items-center gap-2">
							<span className="whitespace-nowrap font-medium">
								等级：
							</span>
							<Select
								disallowEmptySelection
								aria-label="选择通知等级"
								classNames={compactSelectClassNames}
								isDisabled={isSaving}
								selectedKeys={levelSelectedKeys}
								selectionMode="single"
								size="sm"
								variant="flat"
								onSelectionChange={(keys) => {
									const key = getSingleSelectionKey(keys);
									const option = LEVEL_OPTIONS.find(
										(item) => item.key === key
									);
									if (option !== undefined) {
										setLevel(option.key);
									}
								}}
							>
								{LEVEL_OPTIONS.map((option) => (
									<SelectItem
										key={option.key}
										textValue={option.label}
									>
										{option.label}
									</SelectItem>
								))}
							</Select>
						</div>
						<div className="flex items-center gap-2">
							<span className="whitespace-nowrap font-medium">
								受众：
							</span>
							<Select
								disallowEmptySelection
								aria-label="选择通知受众"
								classNames={audienceSelectClassNames}
								isDisabled={isSaving}
								selectedKeys={audienceSelectedKeys}
								selectionMode="single"
								size="sm"
								variant="flat"
								onSelectionChange={(keys) => {
									const key = getSingleSelectionKey(keys);
									const option = AUDIENCE_OPTIONS.find(
										(item) => item.key === key
									);
									if (option !== undefined) {
										setAudience(option.key);
									}
								}}
							>
								{AUDIENCE_OPTIONS.map((option) => (
									<SelectItem
										key={option.key}
										textValue={option.label}
									>
										{option.label}
									</SelectItem>
								))}
							</Select>
						</div>
					</div>
					<div className="space-y-2 rounded-small border border-default-200/80 px-3 py-3">
						<div className="flex flex-wrap items-center justify-between gap-2">
							<span className="inline-flex items-center gap-2 text-small font-medium text-foreground-700">
								<FontAwesomeIcon
									icon={faLanguage}
									className="w-3.5 text-foreground-400"
								/>
								目标语言
							</span>
							<span className="text-tiny text-foreground-500">
								{locales.length === 0
									? '全部语言'
									: `已选择${locales.length}种语言`}
							</span>
						</div>
						<Select
							aria-label="选择目标语言"
							classNames={localeSelectClassNames}
							isDisabled={isSaving}
							selectedKeys={localesSelectedKeys}
							selectionMode="multiple"
							size="sm"
							variant="flat"
							onSelectionChange={handleLocalesSelectionChange}
						>
							{SUPPORTED_LOCALES.map((locale) => (
								<SelectItem
									key={locale}
									textValue={LOCALE_LABEL_MAP[locale]}
								>
									{LOCALE_LABEL_MAP[locale]}
								</SelectItem>
							))}
						</Select>
						<p className="text-tiny text-foreground-500">
							不选择表示全部语言；未填写翻译的语言不会展示该通知（简体中文始终按上方内容展示）。
						</p>
					</div>
					{audience === 'targeted' && (
						<div className="space-y-3 rounded-small border border-default-200/80 px-3 py-3">
							<div className="flex flex-wrap items-center justify-between gap-2">
								<span className="inline-flex items-center gap-2 text-small font-medium text-foreground-700">
									<FontAwesomeIcon
										icon={faUsers}
										className="w-3.5 text-foreground-400"
									/>
									指定用户
								</span>
								<span className="text-tiny text-foreground-500">
									已选择{targetUsers.length}个用户
								</span>
							</div>
							<Autocomplete
								allowsCustomValue
								defaultItems={targetUserOptions}
								inputValue={targetUserQuery}
								isDisabled={isSaving}
								isLoading={isTargetUsersLoading}
								isVirtualized={false}
								label="搜索用户名、昵称或用户ID"
								placeholder="输入用户名、昵称或用户ID"
								selectedKey={null}
								size="sm"
								startContent={
									<AdminInputIcon icon={faMagnifyingGlass} />
								}
								variant="flat"
								classNames={targetUserAutocompleteClassNames}
								onInputChange={setTargetUserQuery}
								onSelectionChange={handleTargetUserSelect}
							>
								{(user) => (
									<AutocompleteItem
										key={user.id}
										textValue={`${user.username} ${user.nickname ?? ''} ${user.id}`}
									>
										<div className="flex min-w-0 flex-col">
											<span className="truncate text-small font-medium">
												{user.nickname === null
													? user.username
													: `${user.username}（${user.nickname}）`}
											</span>
											<span className="truncate font-mono text-tiny text-foreground-400">
												{user.id}
											</span>
										</div>
									</AutocompleteItem>
								)}
							</Autocomplete>
							{targetUsers.length === 0 ? (
								<p className="text-tiny text-danger-500">
									至少选择一个用户后才能保存指定用户通知
								</p>
							) : (
								<div className="flex flex-wrap gap-2">
									{targetUsers.map((user) => (
										<span
											key={user.id}
											className="inline-flex max-w-full items-center gap-2 rounded-small border border-primary/20 bg-primary/10 px-2 py-1 text-small text-primary-700 dark:text-primary"
										>
											<span className="min-w-0">
												<span className="block truncate font-medium">
													{createTargetUserLabel(
														user
													)}
												</span>
												<span className="block truncate font-mono text-[0.65rem] opacity-70">
													{user.id}
												</span>
											</span>
											<Button
												isIconOnly
												aria-label={`移除${createTargetUserLabel(user)}`}
												className="h-6 min-h-6 w-6 min-w-6 shrink-0"
												isDisabled={isSaving}
												radius="sm"
												size="sm"
												variant="light"
												onPress={() => {
													handleRemoveTargetUser(
														user.id
													);
												}}
											>
												<FontAwesomeIcon
													icon={faXmark}
													className="w-3"
												/>
											</Button>
										</span>
									))}
								</div>
							)}
						</div>
					)}
					<div className="space-y-3 rounded-small border border-default-200/80 px-3 py-3">
						<div className="flex flex-wrap items-center gap-2 text-small font-medium text-foreground-700">
							<FontAwesomeIcon
								icon={faLanguage}
								className="w-3.5 text-foreground-400"
							/>
							多语言翻译
							<span className="text-tiny font-normal text-foreground-500">
								简体中文使用上方的标题与HTML内容（必填）；其余语言留空表示该语言不展示。
							</span>
						</div>
						<div className="grid gap-3 xl:grid-cols-2">
							{TRANSLATION_LOCALES.map((locale) => {
								const entry = translations[locale];
								const isPartial =
									checkTranslationEntryPartial(entry);

								return (
									<div
										key={locale}
										className="min-w-0 space-y-2 rounded-small border border-default-200/60 p-3"
									>
										<div className="flex flex-wrap items-center justify-between gap-2 text-small font-medium">
											<span>
												{LOCALE_LABEL_MAP[locale]}
											</span>
											{isPartial && (
												<span className="text-tiny font-normal text-danger-500">
													需同时填写标题与内容，否则保存失败
												</span>
											)}
										</div>
										<AdminInput
											aria-label={`${LOCALE_LABEL_MAP[locale]}标题`}
											isDisabled={isSaving}
											label="标题"
											maxLength={
												MAX_ANNOUNCEMENT_TITLE_LENGTH
											}
											value={entry?.title ?? ''}
											onValueChange={(value) => {
												handleTranslationChange(
													locale,
													'title',
													value
												);
											}}
										/>
										<Textarea
											aria-label={`${LOCALE_LABEL_MAP[locale]}HTML内容`}
											classNames={adminTextareaClassNames}
											isDisabled={isSaving}
											label="HTML内容"
											maxLength={
												MAX_ANNOUNCEMENT_HTML_LENGTH
											}
											minRows={4}
											value={entry?.html ?? ''}
											onValueChange={(value) => {
												handleTranslationChange(
													locale,
													'html',
													value
												);
											}}
										/>
									</div>
								);
							})}
						</div>
					</div>
					<div className="grid gap-3 md:grid-cols-3">
						<div className="space-y-1.5">
							<span className="text-small font-medium text-foreground-600">
								优先级
							</span>
							<AdminInput
								aria-label="优先级"
								isDisabled={isSaving}
								type="number"
								value={priority}
								onValueChange={setPriority}
							/>
						</div>
						<div className="space-y-1.5">
							<span className="text-small font-medium text-foreground-600">
								开始时间
							</span>
							<AdminInput
								aria-label="开始时间"
								isDisabled={isSaving}
								type="datetime-local"
								value={startsAtInput}
								onValueChange={setStartsAtInput}
							/>
						</div>
						<div className="space-y-1.5">
							<span className="text-small font-medium text-foreground-600">
								结束时间
							</span>
							<AdminInput
								aria-label="结束时间"
								isDisabled={isSaving}
								type="datetime-local"
								value={endsAtInput}
								onValueChange={setEndsAtInput}
							/>
						</div>
					</div>
					<div className="flex flex-wrap gap-4 rounded-small border border-default-200/80 px-3 py-2">
						<Switch
							className="shrink-0 whitespace-nowrap"
							isDisabled={isSaving}
							isSelected={enabled}
							onValueChange={setEnabled}
						>
							启用
						</Switch>
						<Switch
							className="shrink-0 whitespace-nowrap"
							isDisabled={isSaving}
							isSelected={dismissible}
							onValueChange={setDismissible}
						>
							允许单条关闭
						</Switch>
					</div>
				</AdminPanel>

				<div className="min-w-0 space-y-4">
					<AdminPanel className="min-w-0 space-y-3">
						<AdminPanelTitle
							className="mb-0"
							icon={faClockRotateLeft}
						>
							版本历史
						</AdminPanelTitle>
						{hasVersionRows ? (
							<AdminTable>
								<AdminTableHeader>
									<AdminTableHeaderRow>
										<AdminTableHeadCell>
											版本
										</AdminTableHeadCell>
										<AdminTableHeadCell>
											动作
										</AdminTableHeadCell>
										<AdminTableHeadCell>
											变更
										</AdminTableHeadCell>
									</AdminTableHeaderRow>
								</AdminTableHeader>
								<tbody>
									{versions.versions.map((version) => (
										<AdminTableRow key={version.id}>
											<AdminTableCell align="top">
												<div className="whitespace-nowrap font-medium">
													#{version.revision}
												</div>
												<div className="whitespace-nowrap text-tiny text-foreground-500">
													{new Date(
														version.changed_at
													).toLocaleString('zh-CN')}
												</div>
											</AdminTableCell>
											<AdminTableCell align="top">
												{
													VERSION_ACTION_LABEL_MAP[
														version.action
													]
												}
												<div className="text-tiny text-foreground-500">
													{version.changed_by ??
														'系统'}
												</div>
											</AdminTableCell>
											<AdminTableCell
												align="top"
												className="min-w-80 max-w-[36rem]"
											>
												{version.changed_fields
													.length === 0 ? (
													<span className="text-foreground-400">
														无字段变化
													</span>
												) : (
													<div className="min-w-0 space-y-1">
														{version.changed_fields.map(
															(field) => (
																<div
																	key={
																		field.field
																	}
																	className="flex min-w-0 flex-wrap items-baseline gap-x-1 text-tiny leading-5"
																>
																	<span className="shrink-0 font-medium">
																		{getChangedFieldLabel(
																			field.field
																		)}
																	</span>
																	<span className="shrink-0 text-foreground-400">
																		：
																	</span>
																	<span className="min-w-0 max-w-full text-foreground-600 [overflow-wrap:anywhere]">
																		{getChangedFieldValue(
																			field.previous
																		)}
																	</span>
																	<span className="shrink-0 text-foreground-400">
																		→
																	</span>
																	<span className="min-w-0 max-w-full text-foreground-600 [overflow-wrap:anywhere]">
																		{getChangedFieldValue(
																			field.next
																		)}
																	</span>
																</div>
															)
														)}
													</div>
												)}
											</AdminTableCell>
										</AdminTableRow>
									))}
								</tbody>
							</AdminTable>
						) : (
							<AdminEmptyState icon={faClockRotateLeft}>
								暂无版本记录
							</AdminEmptyState>
						)}
					</AdminPanel>
				</div>
			</div>
		</AdminShell>
	);
}
