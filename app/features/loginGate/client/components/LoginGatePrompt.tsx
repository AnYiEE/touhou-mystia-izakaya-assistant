'use client';

import { faRightToBracket } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { cn } from '@heroui/theme';
import { memo, useCallback, useEffect, useId } from 'react';

import { useDesignPreferences } from '@/design/preferences/DesignPreferencesContext';
import { getBottomNudgeSurfaceClassName } from '@/design/ui/components/bottomNudgeStyles';
import Button from '@/design/ui/components/button';

import { trackEvent } from '@/features/analytics/client/trackEvent';
import {
	useLoginGate,
	useLoginGateDisplayMode,
} from '@/features/loginGate/client/LoginGateContext';
import {
	type TLoginGateMessageKey,
	loginGateMessages,
} from '@/features/loginGate/client/messages';
import type {
	TLoginGateCountKind,
	TLoginGateModuleKey,
} from '@/features/loginGate/contracts';

import { useI18n } from '@/shared/i18n/useI18n';

const TITLE_MESSAGE_KEYS = {
	'catalog.itemDetails': 'loginGate.title.catalogItemDetails',
	'guest.details': 'loginGate.title.guestDetails',
	'meal.save': 'loginGate.title.mealSave',
	'recommendation.specialGuestPlans': 'loginGate.title.specialGuestPlans',
	'recommendation.suggestedMeals': 'loginGate.title.suggestedMeals',
} as const satisfies Record<TLoginGateModuleKey, TLoginGateMessageKey>;

function getLoginGateNudgeSurfaceClassName(isHighAppearance: boolean) {
	return cn(
		getBottomNudgeSurfaceClassName(isHighAppearance),
		isHighAppearance && '!bg-content1/90 dark:!bg-content1/95'
	);
}

/**
 * - `plain`: no surface of its own; for a section inside a host card.
 * - `card`: a raised card, e.g. inside a popover.
 * - `bar`: an integrated footer for a scrolling host such as a modal.
 */
type TLoginGatePromptVariant = 'bar' | 'card' | 'plain';

interface IProps {
	className?: string;
	/** Shows "N more …" as the heading instead of the module title. */
	count?: { kind: TLoginGateCountKind; value: number };
	headingId?: string;
	/** Right-aligns the action row and places the primary action last. */
	isActionsEndAligned?: boolean;
	moduleKey: TLoginGateModuleKey;
	/** Render even in full mode, for hosts that open it on demand (save). */
	shouldIgnoreMode?: boolean;
	variant?: TLoginGatePromptVariant;
}

export default memo<IProps>(function LoginGatePrompt({
	className,
	count,
	headingId: providedHeadingId,
	isActionsEndAligned = false,
	moduleKey,
	shouldIgnoreMode = false,
	variant = 'plain',
}) {
	const { t } = useI18n(loginGateMessages);
	const { isHighAppearance } = useDesignPreferences();
	const {
		canSuppress,
		isLoginPending,
		onLogin,
		onSuppress,
		primaryActionRef,
	} = useLoginGate();
	const displayMode = useLoginGateDisplayMode();

	const generatedHeadingId = useId();
	const headingId = providedHeadingId ?? generatedHeadingId;
	const isPromptVisible = displayMode !== 'full' || shouldIgnoreMode;

	useEffect(() => {
		if (isPromptVisible) {
			trackEvent.withoutInteractionCount(
				trackEvent.category.show,
				'loginGate.promptShown',
				`${moduleKey}:${variant}`
			);
		}
	}, [isPromptVisible, moduleKey, variant]);

	const handleLogin = useCallback(() => {
		trackEvent(trackEvent.category.click, 'loginGate.login', moduleKey);
		onLogin();
	}, [moduleKey, onLogin]);

	const handleSuppress = useCallback(() => {
		trackEvent(trackEvent.category.click, 'loginGate.suppress', moduleKey);
		onSuppress();
	}, [moduleKey, onSuppress]);

	if (!isPromptVisible) {
		return null;
	}

	const isRevealing = displayMode === 'revealing';
	const headingElement = (
		<h3
			id={headingId}
			className={cn(
				'text-small font-semibold leading-5 text-foreground',
				variant === 'bar' && 'font-medium'
			)}
		>
			{count === undefined
				? t(
						canSuppress
							? TITLE_MESSAGE_KEYS[moduleKey]
							: moduleKey === 'meal.save'
								? 'loginGate.title.force.save'
								: 'loginGate.title.force.view'
					)
				: t(
						count.value === 1
							? `loginGate.count.${count.kind}.one`
							: `loginGate.count.${count.kind}.other`,
						{ count: count.value }
					)}
		</h3>
	);
	const reasonElement = (
		<p
			className={cn(
				'text-cjk-flow text-tiny leading-5',
				variant === 'bar' ? 'text-foreground-500' : 'text-default-700'
			)}
		>
			{t(canSuppress ? 'loginGate.reason' : 'loginGate.reason.force')}
		</p>
	);
	const loginButton = (
		<Button
			ref={primaryActionRef}
			data-login-gate-primary
			color="primary"
			isLoading={isLoginPending}
			size="sm"
			startContent={
				isLoginPending ? undefined : (
					<FontAwesomeIcon icon={faRightToBracket} />
				)
			}
			variant="flat"
			onPress={handleLogin}
		>
			{t('loginGate.action.login')}
		</Button>
	);
	const suppressButton = (
		<Button
			size="sm"
			variant="light"
			onPress={handleSuppress}
			className="px-2 text-default-700 data-[hover=true]:text-foreground"
		>
			{t('loginGate.action.suppress')}
		</Button>
	);
	const shouldPlacePrimaryActionLast =
		variant === 'bar' || variant === 'card' || isActionsEndAligned;
	const actionElements = (
		<div
			className={cn(
				'flex items-center gap-x-1 gap-y-1.5',
				shouldPlacePrimaryActionLast
					? 'flex-wrap-reverse'
					: 'flex-wrap',
				variant === 'bar'
					? 'shrink-0 items-center gap-2 self-end'
					: variant === 'card' || isActionsEndAligned
						? 'mt-2.5 justify-end'
						: 'mt-2.5'
			)}
		>
			{canSuppress ? (
				<>
					{shouldPlacePrimaryActionLast
						? suppressButton
						: loginButton}
					{shouldPlacePrimaryActionLast
						? loginButton
						: suppressButton}
				</>
			) : (
				loginButton
			)}
		</div>
	);

	return (
		<section
			aria-labelledby={headingId}
			data-login-gate-prompt={variant}
			className={cn(
				'text-left transition-opacity duration-200 motion-reduce:transition-none',
				variant === 'card' &&
					cn(
						'w-full max-w-xl rounded-large p-3 shadow-small',
						isHighAppearance
							? 'bg-content1/90 backdrop-blur dark:bg-content1/95'
							: 'bg-content1'
					),
				variant === 'bar' &&
					cn(
						getLoginGateNudgeSurfaceClassName(isHighAppearance),
						'!max-w-none !flex-col !items-stretch !gap-3'
					),
				isRevealing && 'pointer-events-none opacity-0',
				className
			)}
		>
			{variant === 'bar' ? (
				<>
					<div className="flex min-w-0 flex-col gap-0.5">
						{headingElement}
						{reasonElement}
					</div>
					{actionElements}
				</>
			) : (
				<div>
					<div className="min-w-0 space-y-1">
						{headingElement}
						{reasonElement}
					</div>
					{actionElements}
				</div>
			)}
		</section>
	);
});
