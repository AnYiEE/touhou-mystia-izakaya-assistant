'use client';

import { cn } from '@heroui/theme';
import { type PropsWithChildren, memo } from 'react';

import { useLoginGateDisplayMode } from '@/features/loginGate/client/LoginGateContext';

interface IProps {
	as?: 'div' | 'span';
	className?: string | undefined;
	variant?: 'content' | 'icon' | 'tachie';
}

/**
 * Blurs real host content without hiding its layout. Labels and controls that
 * should remain readable stay outside this wrapper.
 */
export default memo<IProps & PropsWithChildren>(
	function LoginGateProtectedContent({
		as = 'div',
		children,
		className,
		variant = 'content',
	}) {
		const displayMode = useLoginGateDisplayMode();
		const Component = as;
		const isProtected = displayMode === 'preview';
		const isIcon = variant === 'icon';
		const isTachie = variant === 'tachie';

		return (
			<Component
				aria-hidden={isProtected ? true : undefined}
				inert={isProtected}
				className={cn(className, {
					'login-gate-protected-content':
						!isIcon && !isTachie && displayMode === 'preview',
					'login-gate-protected-content-revealing':
						!isIcon && !isTachie && displayMode === 'revealing',
					'login-gate-protected-icon':
						isIcon && displayMode === 'preview',
					'login-gate-protected-icon-revealing':
						isIcon && displayMode === 'revealing',
					'login-gate-protected-tachie':
						isTachie && displayMode === 'preview',
					'login-gate-protected-tachie-revealing':
						isTachie && displayMode === 'revealing',
				})}
			>
				{children}
			</Component>
		);
	}
);
