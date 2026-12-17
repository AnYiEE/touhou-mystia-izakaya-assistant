export type TOverlayId =
	| 'account.data-manager'
	| 'account.email-verification-required'
	| 'account.legal'
	| 'account.legal-required'
	| 'account.logout-recovery'
	| 'account.main'
	| 'account.password-required'
	| 'account.session-required'
	| 'account.sync-conflict'
	| 'donation'
	| 'global.search'
	| 'navigation.mobile-menu'
	| 'normal-guest.info'
	| 'preferences'
	| 'preferences.hidden-beverages'
	| 'preferences.hidden-foods'
	| 'preferences.hidden-ingredients'
	| 'special-guest.info'
	| 'special-guest.plan-drawer';

export type TOverlayPriority = 'blocking' | 'passive' | 'task';

export type TOverlayPresentationState =
	'active' | 'closed' | 'closing' | 'covered' | 'opening' | 'queued';

export type TOverlayCloseReason = 'coordinator' | 'escape';

export type TOverlayRequestResult =
	| { status: 'activated' }
	| { status: 'queued' }
	| {
			reason:
				| 'blocking-active'
				| 'parent-inactive'
				| 'task-active'
				| 'transition-active'
				| 'tutorial-active';
			status: 'rejected';
	  }
	| { status: 'stale' };

export interface IOverlayDefinition {
	blockingRank?: number;
	exitDelayMs: number;
	preserveChildBackdropBlur?: boolean;
	priority: TOverlayPriority;
}

export interface IOverlayRegistration {
	canActivate?: () => boolean;
	dismissable?: () => boolean;
	getExitDelayMs?: () => number | undefined;
	getRootElement?: () => HTMLElement | null;
	id: TOverlayId;
	onRequestClose?: (reason: TOverlayCloseReason) => void;
	requestOwnership?: 'component' | 'external';
	shortcuts?: ReadonlyArray<IOverlayShortcutDefinition>;
}

export interface IOverlayShortcutDefinition {
	canHandle?: (event: KeyboardEvent) => boolean;
	matches: (event: KeyboardEvent) => boolean;
	onTrigger: () => void;
}

export interface IOverlayCoordinatorSnapshot {
	activeBlockerId: null | TOverlayId;
	isBlockingTransition: boolean;
	isTaskTransition: boolean;
	isTutorialActive: boolean;
	passiveActiveId: null | TOverlayId;
	passiveQueue: TOverlayId[];
	pendingBlockerId: null | TOverlayId;
	pendingTaskId: null | TOverlayId;
	taskStack: TOverlayId[];
}

export interface IOverlayOpenOptions {
	onActivate?: () => void;
}

export interface IOverlayHandoffOptions {
	fromId: TOverlayId;
	isValid?: () => boolean;
	onCloseSource: () => void;
	onOpenTarget: () => void;
	toId: TOverlayId;
}

export interface IOverlayPushChildOptions {
	childId: TOverlayId;
	onOpenChild: () => void;
	parentId: TOverlayId;
}

export interface ITutorialLease {
	release: () => void;
}

export interface ITutorialLeaseOptions {
	onPreempt?: () => void;
}
