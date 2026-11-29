'use client';

import { type ReactElement, memo } from 'react';

import Tooltip, { type ITooltipProps } from '@/design/ui/components/tooltip';

import { useIsLoginGateProtectedContent } from '@/features/loginGate/client/components/LoginGateProtectedContent';

type TProps = ITooltipProps & { children: ReactElement };

export default memo<TProps>(function LoginGateTooltip({ children, ...props }) {
	const isProtected = useIsLoginGateProtectedContent();

	return isProtected ? children : <Tooltip {...props}>{children}</Tooltip>;
});
