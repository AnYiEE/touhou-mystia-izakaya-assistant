type TBottomNudgeOwner = 'pwa' | 'scroll-performance' | 'support';

let activeOwner: TBottomNudgeOwner | null = null;
const listeners = new Set<() => void>();

function setBottomNudgeOwner(owner: TBottomNudgeOwner | null) {
	if (activeOwner === owner) {
		return;
	}
	activeOwner = owner;
	listeners.forEach((listener) => {
		listener();
	});
}

export function subscribeToBottomNudgeOwner(listener: () => void) {
	listeners.add(listener);
	return () => {
		listeners.delete(listener);
	};
}

export function claimBottomNudge(owner: TBottomNudgeOwner) {
	if (activeOwner === null || activeOwner === owner) {
		setBottomNudgeOwner(owner);
		return true;
	}

	// Installation prompts can take over the slot from another nudge.
	if (owner === 'pwa') {
		setBottomNudgeOwner(owner);
		return true;
	}

	return false;
}

export function releaseBottomNudge(owner: TBottomNudgeOwner) {
	if (activeOwner === owner) {
		setBottomNudgeOwner(null);
	}
}

export function getBottomNudgeOwner() {
	return activeOwner;
}
