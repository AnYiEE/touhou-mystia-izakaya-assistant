'use client';

import { cn } from '@heroui/theme';
import {
	type PropsWithChildren,
	createContext,
	memo,
	useContext,
	useEffect,
	useRef,
} from 'react';

import {
	useLoginGate,
	useLoginGateDisplayMode,
} from '@/features/loginGate/client/LoginGateContext';

interface IProps {
	as?: 'div' | 'span';
	className?: string | undefined;
	variant?: 'content' | 'icon' | 'tachie';
}

const LoginGateProtectedContentContext = createContext(false);

export function useIsLoginGateProtectedContent() {
	return useContext(LoginGateProtectedContentContext);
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
		const { isPending, primaryActionRef } = useLoginGate();
		const Component = as;
		const isProtected = displayMode === 'preview';
		const isIcon = variant === 'icon';
		const isTachie = variant === 'tachie';
		const elementRef = useRef<HTMLElement>(null);
		const hadFocusRef = useRef(false);
		const isProtectedRef = useRef(isProtected);
		isProtectedRef.current = isProtected;

		// Passive effects run after sibling refs, including the login action.
		useEffect(() => {
			if (!isProtected) {
				hadFocusRef.current = false;
				return;
			}
			if (elementRef.current?.contains(document.activeElement) === true) {
				hadFocusRef.current = true;
			}
			if (isPending || !hadFocusRef.current) {
				return;
			}
			hadFocusRef.current = false;
			primaryActionRef.current?.focus();
		}, [isPending, isProtected, primaryActionRef]);

		return (
			<LoginGateProtectedContentContext value={isProtected}>
				<Component
					ref={(node: HTMLDivElement | HTMLSpanElement | null) => {
						elementRef.current = node;
					}}
					onBlurCapture={(event) => {
						if (
							event.relatedTarget instanceof Node &&
							elementRef.current?.contains(
								event.relatedTarget
							) === true
						) {
							return;
						}
						if (!isProtectedRef.current) {
							hadFocusRef.current = false;
						}
					}}
					onFocusCapture={() => {
						hadFocusRef.current = true;
					}}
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
			</LoginGateProtectedContentContext>
		);
	}
);
