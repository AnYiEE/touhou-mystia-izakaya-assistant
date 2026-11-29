'use client';

import { type ReactNode, type RefObject, memo, useId, useRef } from 'react';

import Popover, { PopoverContent } from '@/design/ui/components/popover';

import LoginGatePrompt from '@/features/loginGate/client/components/LoginGatePrompt';
import type { TLoginGateModuleKey } from '@/features/loginGate/contracts';

interface IProps {
	/** The host's trigger subtree, e.g. the save button with its tooltip. */
	children: ReactNode;
	isOpen: boolean;
	moduleKey: TLoginGateModuleKey;
	onOpenChange: (isOpen: boolean) => void;
}

/**
 * Anchors the prompt to an action the gate has stopped, such as saving a
 * meal. The trigger keeps its own press handling; the gate logic opens this.
 */
export default memo<IProps>(function LoginGateActionPopover({
	children,
	isOpen,
	moduleKey,
	onOpenChange,
}) {
	const anchorRef = useRef<HTMLSpanElement>(null);
	const headingId = useId();

	return (
		<Popover
			showArrow
			isOpen={isOpen}
			placement="top"
			// HeroUI still types `triggerRef` with the pre-React 19 non-null
			// `RefObject`; it reads `current` only after the anchor mounts.
			triggerRef={anchorRef as RefObject<HTMLElement>}
			onOpenChange={onOpenChange}
		>
			<span ref={anchorRef} className="inline-flex">
				{children}
			</span>
			<PopoverContent aria-labelledby={headingId}>
				<div className="w-72 max-w-[calc(100vw-2rem)] p-2">
					<LoginGatePrompt
						headingId={headingId}
						isActionsEndAligned
						shouldIgnoreMode
						moduleKey={moduleKey}
					/>
				</div>
			</PopoverContent>
		</Popover>
	);
});
