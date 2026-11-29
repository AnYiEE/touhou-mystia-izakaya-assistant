'use client';

import { store } from '@davstack/store';
import { BroadcastChannel } from 'broadcast-channel';
import { useLayoutEffect } from 'react';

import { createAccountClientId } from '@/features/account/client/clientId';

import { PUBLIC_RUNTIME_CONFIG } from '@/infrastructure/environment/publicRuntimeConfig';
import { getLogSafeErrorCode } from '@/infrastructure/logging/errorCode';

const LOGIN_GATE_SESSION_COOKIE = 'login_gate_prompt_suppressed';
const LOGIN_GATE_SESSION_PROBE_COOKIE = 'login_gate_session_probe';
const LOGIN_GATE_SESSION_CHANNEL = 'login-gate-session-v1';
const loginGateSessionProbeCookieName = `${LOGIN_GATE_SESSION_PROBE_COOKIE}_${createAccountClientId()}`;

interface ILoginGateSessionMessage {
	isLoginPromptSuppressed: true;
}

const loginGateSessionStore = store({
	isAvailable: false,
	isLoginPromptSuppressed: false,
});

let sessionChannel: BroadcastChannel<ILoginGateSessionMessage> | null = null;
let isStarted = false;

function getCookieSuffix() {
	return location.protocol === 'https:' ? '; Secure' : '';
}

function expireCookie(name: string) {
	document.cookie = `${name}=; Max-Age=0; Path=/; SameSite=Lax${getCookieSuffix()}`;
}

function readRawCookie(name: string) {
	const prefix = `${name}=`;
	const cookie = document.cookie
		.split(';')
		.map((part) => part.trim())
		.find((part) => part.startsWith(prefix));
	return cookie === undefined ? null : cookie.slice(prefix.length);
}

function checkSessionCookieAvailable() {
	try {
		document.cookie = `${loginGateSessionProbeCookieName}=1; Path=/; SameSite=Lax${getCookieSuffix()}`;
		const isWritable =
			readRawCookie(loginGateSessionProbeCookieName) === '1';
		expireCookie(loginGateSessionProbeCookieName);
		return isWritable;
	} catch {
		return false;
	}
}

function readSessionCookie(): boolean | null {
	try {
		const value = readRawCookie(LOGIN_GATE_SESSION_COOKIE);
		if (value === null) {
			return false;
		}
		return value === '1' ? true : null;
	} catch {
		return null;
	}
}

function setSessionState(
	isAvailable: boolean,
	isLoginPromptSuppressed: boolean
) {
	loginGateSessionStore.set({ isAvailable, isLoginPromptSuppressed });
}

function broadcastSuppression() {
	if (sessionChannel === null) {
		return;
	}
	const channel = sessionChannel;
	void channel
		.postMessage({ isLoginPromptSuppressed: true })
		.catch((error: unknown) => {
			console.warn('Login gate session broadcast failed.', {
				errorCode: getLogSafeErrorCode(error),
			});
			if (sessionChannel !== channel) {
				return;
			}
			setSessionState(false, false);
		});
}

export function useLoginGateSessionState() {
	return {
		isAvailable: loginGateSessionStore.isAvailable.use(),
		isLoginPromptSuppressed:
			loginGateSessionStore.isLoginPromptSuppressed.use(),
	};
}

export function getLoginGateSessionSnapshot() {
	return {
		isAvailable: loginGateSessionStore.isAvailable.get(),
		isLoginPromptSuppressed:
			loginGateSessionStore.isLoginPromptSuppressed.get(),
	};
}

export function writeLoginGatePromptSuppression() {
	if (!loginGateSessionStore.isAvailable.get()) {
		return false;
	}

	try {
		document.cookie = `${LOGIN_GATE_SESSION_COOKIE}=1; Path=/; SameSite=Lax${getCookieSuffix()}`;
		if (readSessionCookie() !== true) {
			setSessionState(false, false);
			return false;
		}
	} catch {
		setSessionState(false, false);
		return false;
	}

	setSessionState(true, true);
	broadcastSuppression();
	return true;
}

export function startLoginGateSessionRuntime() {
	if (!PUBLIC_RUNTIME_CONFIG.isAccountFeatureClientEnabled) {
		setSessionState(false, false);
		return () => {};
	}
	if (isStarted) {
		return () => {};
	}
	isStarted = true;

	try {
		sessionChannel = new BroadcastChannel<ILoginGateSessionMessage>(
			LOGIN_GATE_SESSION_CHANNEL,
			{ webWorkerSupport: false }
		);
		sessionChannel.addEventListener('message', () => {
			setSessionState(true, true);
		});
	} catch (error) {
		console.warn('Login gate session channel unavailable.', {
			errorCode: getLogSafeErrorCode(error),
		});
		sessionChannel = null;
		setSessionState(false, false);
		return () => {
			isStarted = false;
		};
	}

	const isCookieAvailable = checkSessionCookieAvailable();
	const isSuppressed = isCookieAvailable ? readSessionCookie() : null;
	if (!isCookieAvailable || isSuppressed === null) {
		void sessionChannel.close();
		sessionChannel = null;
		setSessionState(false, false);
		return () => {
			isStarted = false;
		};
	}

	setSessionState(true, isSuppressed);
	return () => {
		void sessionChannel?.close();
		sessionChannel = null;
		isStarted = false;
		setSessionState(false, false);
	};
}

export function LoginGateSessionBootstrap() {
	useLayoutEffect(() => startLoginGateSessionRuntime(), []);
	return null;
}
