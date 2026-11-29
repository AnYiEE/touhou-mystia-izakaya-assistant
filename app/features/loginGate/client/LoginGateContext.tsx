'use client';

import {
	type PropsWithChildren,
	type RefObject,
	createContext,
	createRef,
	useContext,
	useEffect,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
} from 'react';

import { useReducedMotion } from '@/design/ui/hooks/useReducedMotion';

import type { TLoginGateMode } from '@/features/loginGate/contracts';

/**
 * Host presentation state only. Server policy and metering snapshots must use
 * a separate synchronous store/ref rather than a rendered Context snapshot.
 */
export interface ILoginGateState {
	canSuppress: boolean;
	isPending: boolean;
	isLoginPending: boolean;
	mode: TLoginGateMode;
	onLogin: () => void;
	onSuppress: () => void;
}

interface ILoginGateContextValue extends ILoginGateState {
	/** The login button of the host's prompt; the veil hands focus to it. */
	primaryActionRef: RefObject<HTMLButtonElement | null>;
}

/**
 * - `full`: render the host unchanged.
 * - `preview`: first sample clear, remainder veiled.
 * - `revealing`: the veil is dissolving after the gate was lifted.
 */
type TLoginGateDisplayMode = TLoginGateMode | 'revealing';

const LOGIN_GATE_REVEAL_MS = 320;

function ignoreAction() {
	// Without a provider the host is in full mode and has no gate actions.
}

const FULL_CONTEXT_VALUE: ILoginGateContextValue = {
	canSuppress: true,
	isLoginPending: false,
	isPending: false,
	mode: 'full',
	onLogin: ignoreAction,
	onSuppress: ignoreAction,
	primaryActionRef: createRef<HTMLButtonElement>(),
};

const LoginGateContext = createContext<ILoginGateContextValue | null>(null);

export function LoginGateProvider({
	children,
	state,
}: PropsWithChildren<{ state: ILoginGateState }>) {
	const primaryActionRef = useRef<HTMLButtonElement>(null);
	const {
		canSuppress,
		isLoginPending,
		isPending,
		mode,
		onLogin,
		onSuppress,
	} = state;

	const value = useMemo<ILoginGateContextValue>(
		() => ({
			canSuppress,
			isLoginPending,
			isPending,
			mode,
			onLogin,
			onSuppress,
			primaryActionRef,
		}),
		[canSuppress, isLoginPending, isPending, mode, onLogin, onSuppress]
	);

	return <LoginGateContext value={value}>{children}</LoginGateContext>;
}

export function useLoginGate(): ILoginGateContextValue {
	return useContext(LoginGateContext) ?? FULL_CONTEXT_VALUE;
}

/**
 * Display mode for one veiled surface. Lifting the gate keeps the veil
 * mounted briefly so it can dissolve instead of snapping away.
 */
export function useLoginGateDisplayMode(): TLoginGateDisplayMode {
	const { isPending, mode } = useLoginGate();
	const isReducedMotion = useReducedMotion();

	const [revealingFrom, setRevealingFrom] = useState<TLoginGateMode>(mode);
	const [isRevealing, setIsRevealing] = useState(false);
	const wasPendingRef = useRef(isPending);

	if (revealingFrom !== mode) {
		setRevealingFrom(mode);
		setIsRevealing(
			revealingFrom === 'preview' &&
				mode === 'full' &&
				!isReducedMotion &&
				!wasPendingRef.current
		);
	}

	useLayoutEffect(() => {
		wasPendingRef.current = isPending;
	}, [isPending]);

	useEffect(() => {
		if (!isRevealing) {
			return;
		}
		const timeoutId = setTimeout(() => {
			setIsRevealing(false);
		}, LOGIN_GATE_REVEAL_MS);
		return () => {
			clearTimeout(timeoutId);
		};
	}, [isRevealing]);

	return isRevealing ? 'revealing' : mode;
}
