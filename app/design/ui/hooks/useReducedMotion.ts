'use client';

import { useContext, useEffect, useState, useSyncExternalStore } from 'react';

import { AnimationEnabledContext } from '@/design/preferences/DesignPreferencesContext';

import { addSafeMediaQueryEventListener } from '@/infrastructure/browser/compatibility/mediaQuery';

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

const EMPTY_UNSUBSCRIBE = () => {};

function getMediaQueryList() {
	if (typeof globalThis.matchMedia !== 'function') {
		return null;
	}

	return globalThis.matchMedia(REDUCED_MOTION_QUERY);
}

function subscribe(onStoreChange: () => void) {
	const mediaQueryList = getMediaQueryList();
	if (mediaQueryList === null) {
		return EMPTY_UNSUBSCRIBE;
	}

	return addSafeMediaQueryEventListener(mediaQueryList, onStoreChange);
}

function getSnapshot() {
	return getMediaQueryList()?.matches ?? false;
}

function getServerSnapshot() {
	return false;
}

export function useSystemReducedMotion() {
	return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

export function useReducedMotion() {
	const isSystemReducedMotion = useSystemReducedMotion();
	const isAnimationEnabled = useContext(AnimationEnabledContext);
	return isSystemReducedMotion || !isAnimationEnabled;
}

export function useReducedMotionWhenOpening(isOpen: boolean) {
	const prefersReducedMotion = useReducedMotion();
	const [isReducedMotion, setIsReducedMotion] =
		useState(prefersReducedMotion);

	useEffect(() => {
		// Some HeroUI overlays replace their content when animation mode changes.
		if (!isOpen) {
			setIsReducedMotion(prefersReducedMotion);
		}
	}, [isOpen, prefersReducedMotion]);

	return isReducedMotion;
}
