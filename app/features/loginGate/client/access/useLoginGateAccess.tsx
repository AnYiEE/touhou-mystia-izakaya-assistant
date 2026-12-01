'use client';

import {
	type PropsWithChildren,
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
} from 'react';

import { accountGate } from '@/features/account/client/accountGate';
import { accountStore } from '@/features/account/client/state/accountStore';
import {
	type ILoginGateState,
	LoginGateProvider,
} from '@/features/loginGate/client/LoginGateContext';
import { useLoginGateSessionState } from '@/features/loginGate/client/session/loginGateSessionRuntime';
import { loginGatePolicyStore } from '@/features/loginGate/client/state/loginGatePolicyStore';
import {
	type ILoginGateAccessResult,
	type TLoginGateAccessMode,
	evaluateLoginGateAccess,
	getLoginGateRecoveryTimerDelay,
	loginGateUsageStore,
	suppressLoginGatePrompt,
} from '@/features/loginGate/client/state/loginGateUsageStore';
import type { TLoginGateModuleKey } from '@/features/loginGate/contracts';
import { useIsTutorialActive } from '@/features/overlays/client';
import type { TOverlayId } from '@/features/overlays/contracts';

type TLoginGateInitialMode = TLoginGateAccessMode | 'pending';

interface ILoginGatePendingAuth {
	continuationKey: string;
	initialUserId: string | null;
	onAuthenticated: (() => void) | null;
}

interface ILoginGateRequestDescriptor {
	continuationKey: string;
	onAuthenticated: (() => void) | null;
	onSuppressed: (() => void) | null;
	shouldReevaluateWhileFull: boolean;
	shouldCount: boolean;
	token: number;
}

interface ILoginGateAccessState {
	canSuppress: boolean;
	isPending: boolean;
	mode: TLoginGateAccessMode;
	nextRecoveryAt: null | number;
}

export interface ILoginGateRequestOptions {
	continuationKey: string;
	onAuthenticated?: () => void;
	onSuppressed?: () => void;
	shouldCount: boolean;
}

export interface ILoginGateAccess {
	bypass: () => void;
	canSuppress: boolean;
	isPending: boolean;
	prepare: () => void;
	request: (
		options: ILoginGateRequestOptions
	) => { didCountEvent: boolean; mode: TLoginGateAccessMode } | null;
	login: () => void;
	mode: TLoginGateAccessMode;
	isLoginPending: boolean;
	suppress: () => void;
}

interface IUseLoginGateAccessOptions {
	initialMode?: TLoginGateInitialMode;
	parentId?: TOverlayId;
}

function useAccountGateSnapshot() {
	const [snapshot, setSnapshot] = useState(accountGate.getSnapshot);
	useEffect(
		() =>
			accountGate.subscribe(() => {
				setSnapshot(accountGate.getSnapshot());
			}),
		[]
	);
	return snapshot;
}

export function useLoginGateAccess(
	moduleKey: TLoginGateModuleKey,
	{ initialMode = 'full', parentId }: IUseLoginGateAccessOptions = {}
): ILoginGateAccess {
	// Unknown access stays fail-open. Pending is tracked separately so it can
	// never turn into a veil without a matching prompt.
	const [state, setState] = useState<ILoginGateAccessState>({
		canSuppress: true,
		isPending: initialMode === 'pending',
		mode: initialMode === 'pending' ? 'full' : initialMode,
		nextRecoveryAt: null,
	});
	const [isLoginPending, setIsLoginPending] = useState(false);
	const [recoveryScheduleRevision, setRecoveryScheduleRevision] = useState(0);
	const lifecycleActiveRef = useRef(true);
	const canSuppressRef = useRef(true);
	const isLoginPendingRef = useRef(false);
	const isSuppressionPendingRef = useRef(false);
	const requestTokenRef = useRef(0);
	const descriptorRef = useRef<ILoginGateRequestDescriptor | null>(null);
	const pendingAuthRef = useRef<ILoginGatePendingAuth | null>(null);
	const modalRequestedRef = useRef(false);
	const modalWasOpenedRef = useRef(false);

	const accountSnapshot = useAccountGateSnapshot();
	const accountModalIsOpen = accountStore.shared.accountModal.isOpen.use();
	const accountIsLoggedIn = accountStore.shared.isLoggedIn.use();
	const currentUser = accountStore.shared.user.use();
	const policy = loginGatePolicyStore.policy.use();
	const session = useLoginGateSessionState();
	const isTutorialActive = useIsTutorialActive();

	const applyResult = useCallback(
		(token: number, result: ILoginGateAccessResult) => {
			if (
				!lifecycleActiveRef.current ||
				requestTokenRef.current !== token
			) {
				return null;
			}
			canSuppressRef.current = result.canSuppress;
			setState({
				canSuppress: result.canSuppress,
				isPending: false,
				mode: result.mode,
				nextRecoveryAt: result.nextRecoveryAt,
			});
			const descriptor = descriptorRef.current;
			if (descriptor !== null) {
				descriptor.shouldReevaluateWhileFull =
					result.shouldReevaluateWhileFull;
			}
			if (!result.isReevaluable && pendingAuthRef.current === null) {
				descriptorRef.current = null;
			}
			return result;
		},
		[]
	);

	const request = useCallback(
		({
			continuationKey,
			onAuthenticated,
			onSuppressed,
			shouldCount,
		}: ILoginGateRequestOptions) => {
			const token = requestTokenRef.current + 1;
			requestTokenRef.current = token;
			descriptorRef.current = {
				continuationKey,
				onAuthenticated: onAuthenticated ?? null,
				onSuppressed: onSuppressed ?? null,
				shouldCount,
				shouldReevaluateWhileFull: false,
				token,
			};
			setState((current) => ({ ...current, isPending: true }));
			const result = evaluateLoginGateAccess({ moduleKey, shouldCount });
			const appliedResult = applyResult(token, result);
			return appliedResult === null
				? null
				: {
						didCountEvent: appliedResult.didCountEvent,
						mode: appliedResult.mode,
					};
		},
		[applyResult, moduleKey]
	);

	const bypass = useCallback(() => {
		requestTokenRef.current += 1;
		descriptorRef.current = null;
		pendingAuthRef.current = null;
		canSuppressRef.current = true;
		isLoginPendingRef.current = false;
		setIsLoginPending(false);
		setState((current) =>
			!current.isPending &&
			current.mode === 'full' &&
			current.nextRecoveryAt === null &&
			current.canSuppress
				? current
				: {
						canSuppress: true,
						isPending: false,
						mode: 'full',
						nextRecoveryAt: null,
					}
		);
	}, []);

	const prepare = useCallback(() => {
		requestTokenRef.current += 1;
		descriptorRef.current = null;
		canSuppressRef.current = true;
		setState((current) =>
			current.isPending && current.nextRecoveryAt === null
				? current
				: {
						...current,
						canSuppress: true,
						isPending: true,
						nextRecoveryAt: null,
					}
		);
	}, []);

	const reevaluate = useCallback(() => {
		const descriptor = descriptorRef.current;
		if (descriptor === null) {
			return;
		}
		const result = evaluateLoginGateAccess({
			moduleKey,
			shouldCount: false,
		});
		applyResult(descriptor.token, result);
	}, [applyResult, moduleKey]);

	useEffect(() => {
		const delay = getLoginGateRecoveryTimerDelay(state.nextRecoveryAt);
		if (state.mode !== 'preview' || delay === null) {
			return;
		}
		const timeoutId = setTimeout(() => {
			reevaluate();
			setRecoveryScheduleRevision((revision) => revision + 1);
		}, delay);
		return () => {
			clearTimeout(timeoutId);
		};
	}, [
		recoveryScheduleRevision,
		reevaluate,
		state.mode,
		state.nextRecoveryAt,
	]);

	useEffect(() => {
		if (state.mode !== 'preview') {
			return;
		}
		return loginGateUsageStore.persistence.modules.onChange(() => {
			reevaluate();
		});
	}, [reevaluate, state.mode]);

	const login = useCallback(() => {
		const descriptor = descriptorRef.current;
		if (descriptor === null || isLoginPendingRef.current) {
			return;
		}
		isLoginPendingRef.current = true;
		pendingAuthRef.current = {
			continuationKey: descriptor.continuationKey,
			initialUserId: currentUser?.id ?? null,
			onAuthenticated: descriptor.onAuthenticated,
		};
		modalRequestedRef.current = true;
		modalWasOpenedRef.current = false;
		setIsLoginPending(true);
		accountStore.openAccountModalAfterAuthentication(parentId);
	}, [currentUser?.id, parentId]);

	const suppress = useCallback(() => {
		const descriptor = descriptorRef.current;
		if (
			descriptor === null ||
			isSuppressionPendingRef.current ||
			!canSuppressRef.current
		) {
			return;
		}
		isSuppressionPendingRef.current = true;
		const finishSuppression = () => {
			if (requestTokenRef.current !== descriptor.token) {
				return;
			}
			pendingAuthRef.current = null;
			isLoginPendingRef.current = false;
			setIsLoginPending(false);
			applyResult(descriptor.token, {
				canSuppress: true,
				didCountEvent: false,
				isReevaluable: false,
				mode: 'full',
				nextRecoveryAt: null,
				shouldReevaluateWhileFull: false,
			});
			descriptor.onSuppressed?.();
		};
		try {
			suppressLoginGatePrompt();
			finishSuppression();
		} finally {
			isSuppressionPendingRef.current = false;
		}
	}, [applyResult]);

	useEffect(() => {
		if (accountModalIsOpen) {
			if (modalRequestedRef.current) {
				modalWasOpenedRef.current = true;
			}
			return;
		}
		if (!modalWasOpenedRef.current) {
			return;
		}

		modalRequestedRef.current = false;
		modalWasOpenedRef.current = false;
		const pending = pendingAuthRef.current;
		if (pending === null || accountIsLoggedIn) {
			return;
		}
		pendingAuthRef.current = null;
		isLoginPendingRef.current = false;
		setIsLoginPending(false);
	}, [accountIsLoggedIn, accountModalIsOpen]);

	useEffect(() => {
		const pending = pendingAuthRef.current;
		const descriptor = descriptorRef.current;
		if (
			pending === null ||
			descriptor === null ||
			!accountSnapshot.isAuthenticated
		) {
			return;
		}
		const userId = currentUser?.id ?? null;
		if (
			pending.initialUserId !== null &&
			pending.initialUserId !== userId
		) {
			pendingAuthRef.current = null;
			isLoginPendingRef.current = false;
			setIsLoginPending(false);
			return;
		}
		if (pending.continuationKey !== descriptor.continuationKey) {
			pendingAuthRef.current = null;
			isLoginPendingRef.current = false;
			setIsLoginPending(false);
			return;
		}

		pendingAuthRef.current = null;
		isLoginPendingRef.current = false;
		canSuppressRef.current = true;
		descriptorRef.current = null;
		setState({
			canSuppress: true,
			isPending: false,
			mode: 'full',
			nextRecoveryAt: null,
		});
		setIsLoginPending(false);
		pending.onAuthenticated?.();
	}, [accountSnapshot.isAuthenticated, currentUser?.id]);

	useEffect(() => {
		const descriptor = descriptorRef.current;
		if (
			descriptor === null ||
			(state.mode !== 'preview' && !descriptor.shouldReevaluateWhileFull)
		) {
			return;
		}
		const result = evaluateLoginGateAccess({
			moduleKey,
			shouldCount: false,
		});
		applyResult(descriptor.token, result);
	}, [
		accountIsLoggedIn,
		accountSnapshot,
		applyResult,
		currentUser?.id,
		isTutorialActive,
		moduleKey,
		policy,
		session.isAvailable,
		session.isLoginPromptSuppressed,
		state.mode,
	]);

	useEffect(() => {
		lifecycleActiveRef.current = true;
		return () => {
			lifecycleActiveRef.current = false;
			void Promise.resolve().then(() => {
				if (lifecycleActiveRef.current) {
					return;
				}
				requestTokenRef.current += 1;
				descriptorRef.current = null;
				pendingAuthRef.current = null;
				isLoginPendingRef.current = false;
				isSuppressionPendingRef.current = false;
			});
		};
	}, []);

	return useMemo(
		() => ({
			bypass,
			canSuppress: state.canSuppress,
			isLoginPending,
			isPending: state.isPending,
			login,
			mode: state.mode,
			prepare,
			request,
			suppress,
		}),
		[
			bypass,
			isLoginPending,
			login,
			prepare,
			request,
			state.canSuppress,
			state.isPending,
			state.mode,
			suppress,
		]
	);
}

export function LoginGateSurface({
	access,
	children,
}: PropsWithChildren<{ access: ILoginGateAccess }>) {
	const state = useMemo<ILoginGateState>(
		() => ({
			canSuppress: access.canSuppress,
			isLoginPending: access.isLoginPending,
			isPending: access.isPending,
			mode: access.mode,
			onLogin: access.login,
			onSuppress: access.suppress,
		}),
		[access]
	);

	return <LoginGateProvider state={state}>{children}</LoginGateProvider>;
}
