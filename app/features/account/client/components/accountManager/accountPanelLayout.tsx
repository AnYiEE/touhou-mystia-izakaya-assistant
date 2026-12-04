'use client';

import {
	FontAwesomeIcon,
	type FontAwesomeIconProps,
} from '@fortawesome/react-fontawesome';
import { cn } from '@heroui/theme';
import { AnimatePresence, motion } from 'framer-motion';
import { type PropsWithChildren, memo, useMemo } from 'react';

import { useDesignPreferences } from '@/design/preferences/DesignPreferencesContext';
import Card from '@/design/ui/components/card';
import { useReducedMotion } from '@/design/ui/hooks/useReducedMotion';
import { MOTION_DURATION_S, MOTION_EASE } from '@/design/ui/motion';

import { type TLocale } from '@/shared/i18n/locale';

const ACCOUNT_COLLAPSE_MOTION_TRANSITION = {
	duration: MOTION_DURATION_S.base,
	ease: MOTION_EASE.standard,
} as const;

const ACCOUNT_AUTH_ENTRY_MOTION_TRANSITION = {
	duration: MOTION_DURATION_S.slow,
	ease: MOTION_EASE.linear,
} as const;
const ACCOUNT_COLLAPSE_MOTION_ANIMATE = { height: 'auto', opacity: 1 } as const;
const ACCOUNT_COLLAPSE_MOTION_HIDDEN = { height: 0, opacity: 0 } as const;
const ACCOUNT_COLLAPSE_SIZE_MOTION_ANIMATE = { height: 'auto' } as const;
const ACCOUNT_COLLAPSE_SIZE_MOTION_HIDDEN = { height: 0 } as const;
const ACCOUNT_COLLAPSE_MOTION_STYLE = { overflow: 'hidden' } as const;

interface IAccountPanelProps extends PropsWithChildren<
	Pick<HTMLDivElementAttributes, 'className'>
> {}

export const AccountPanel = memo<IAccountPanelProps>(function AccountPanel({
	children,
	className,
}) {
	const { isHighAppearance } = useDesignPreferences();

	const classNames = useMemo(
		() => ({
			base: cn('p-4', className, {
				'bg-content1/40 backdrop-blur': isHighAppearance,
			}),
		}),
		[className, isHighAppearance]
	);

	return (
		<Card as="section" fullWidth shadow="sm" classNames={classNames}>
			{children}
		</Card>
	);
});

interface IAccountPanelTitleProps {
	action?: ReactNodeWithoutBoolean;
	children: ReactNodeWithoutBoolean;
	className?: string;
	icon: FontAwesomeIconProps['icon'];
	iconClassName?: string;
}

export const AccountPanelTitle = memo<IAccountPanelTitleProps>(
	function AccountPanelTitle({
		action,
		children,
		className,
		icon,
		iconClassName,
	}) {
		return (
			<div
				className={cn(
					'mb-3 flex items-center gap-2 text-small font-medium text-foreground-700',
					className
				)}
			>
				<FontAwesomeIcon
					icon={icon}
					className={cn('w-4 text-primary-600', iconClassName)}
				/>
				<span className="min-w-0">{children}</span>
				{action === undefined ? null : (
					<span className="ml-auto shrink-0">{action}</span>
				)}
			</div>
		);
	}
);

interface IAccountCollapseMotionProps extends PropsWithChildren<object> {
	className?: string;
	motionKey: number | string;
	shouldAnimateOpacity?: boolean;
}

export const AccountCollapseMotion = memo<IAccountCollapseMotionProps>(
	function AccountCollapseMotion({
		children,
		className,
		motionKey,
		shouldAnimateOpacity = true,
	}) {
		const isReducedMotion = useReducedMotion();
		const shouldRender = children !== null && children !== undefined;
		const animate = shouldAnimateOpacity
			? ACCOUNT_COLLAPSE_MOTION_ANIMATE
			: ACCOUNT_COLLAPSE_SIZE_MOTION_ANIMATE;
		const hidden = shouldAnimateOpacity
			? ACCOUNT_COLLAPSE_MOTION_HIDDEN
			: ACCOUNT_COLLAPSE_SIZE_MOTION_HIDDEN;

		return (
			<AnimatePresence initial={false}>
				{shouldRender ? (
					isReducedMotion ? (
						<div key={motionKey} className={className}>
							<div className="flow-root">{children}</div>
						</div>
					) : (
						<motion.div
							key={motionKey}
							animate={animate}
							exit={hidden}
							initial={hidden}
							style={ACCOUNT_COLLAPSE_MOTION_STYLE}
							transition={ACCOUNT_COLLAPSE_MOTION_TRANSITION}
							className={className}
						>
							<div className="flow-root">{children}</div>
						</motion.div>
					)
				) : null}
			</AnimatePresence>
		);
	}
);

interface IAccountAuthEntryMotionProps extends PropsWithChildren<object> {
	motionKey: 'passkey' | 'password';
}

export const AccountAuthEntryMotion = memo<IAccountAuthEntryMotionProps>(
	function AccountAuthEntryMotion({ children, motionKey }) {
		const isReducedMotion = useReducedMotion();

		if (isReducedMotion) {
			return <div className="flow-root">{children}</div>;
		}

		return (
			<AnimatePresence initial={false}>
				<motion.div
					key={motionKey}
					animate={ACCOUNT_COLLAPSE_MOTION_ANIMATE}
					exit={ACCOUNT_COLLAPSE_MOTION_HIDDEN}
					initial={ACCOUNT_COLLAPSE_MOTION_HIDDEN}
					style={ACCOUNT_COLLAPSE_MOTION_STYLE}
					transition={ACCOUNT_AUTH_ENTRY_MOTION_TRANSITION}
				>
					<div className="flow-root">{children}</div>
				</motion.div>
			</AnimatePresence>
		);
	}
);

interface IAccountAnimatedListProps extends PropsWithChildren<object> {
	className?: string;
}

export const AccountAnimatedList = memo<IAccountAnimatedListProps>(
	function AccountAnimatedList({ children, className }) {
		const isReducedMotion = useReducedMotion();

		if (isReducedMotion) {
			return <div className={cn('space-y-2', className)}>{children}</div>;
		}

		return (
			<motion.div
				layout
				transition={ACCOUNT_COLLAPSE_MOTION_TRANSITION}
				className={cn('space-y-2', className)}
			>
				<AnimatePresence initial={false}>{children}</AnimatePresence>
			</motion.div>
		);
	}
);

export const AccountAnimatedListItem = memo<PropsWithChildren<object>>(
	function AccountAnimatedListItem({ children }) {
		const isReducedMotion = useReducedMotion();

		if (isReducedMotion) {
			return <div className="flow-root">{children}</div>;
		}

		return (
			<motion.div
				layout
				animate={ACCOUNT_COLLAPSE_MOTION_ANIMATE}
				exit={ACCOUNT_COLLAPSE_MOTION_HIDDEN}
				initial={ACCOUNT_COLLAPSE_MOTION_HIDDEN}
				style={ACCOUNT_COLLAPSE_MOTION_STYLE}
				transition={ACCOUNT_COLLAPSE_MOTION_TRANSITION}
			>
				<div className="flow-root">{children}</div>
			</motion.div>
		);
	}
);

interface IAccountInputIconProps extends Pick<FontAwesomeIconProps, 'icon'> {}

export const AccountInputIcon = memo<IAccountInputIconProps>(
	function AccountInputIcon({ icon }) {
		return (
			<span className="pointer-events-none inline-flex -translate-y-px items-center text-default-400">
				<FontAwesomeIcon icon={icon} className="block w-3.5" />
			</span>
		);
	}
);

export function formatSessionTimestamp(timestamp: number, locale: TLocale) {
	return new Date(timestamp).toLocaleString(locale);
}
