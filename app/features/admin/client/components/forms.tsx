'use client';

import { type InputProps } from '@heroui/input';
import { cn } from '@heroui/theme';
import { memo } from 'react';

import Input from '@/design/ui/components/input';

export const ADMIN_COMPACT_CONTROL_CLASS_NAME = 'h-10 min-h-10';

interface IAdminInputProps extends InputProps {}

export const AdminInput = memo<IAdminInputProps>(function AdminInput({
	className,
	classNames,
	label,
	size,
	...props
}) {
	const inputWrapperClassName =
		label === undefined
			? cn(ADMIN_COMPACT_CONTROL_CLASS_NAME, classNames?.inputWrapper)
			: classNames?.inputWrapper;

	return (
		<Input
			className={className}
			classNames={{
				...classNames,
				...(inputWrapperClassName === undefined
					? {}
					: { inputWrapper: inputWrapperClassName }),
			}}
			{...(label === undefined ? {} : { label })}
			{...(size === undefined ? {} : { size })}
			{...props}
		/>
	);
});

export type { IAdminInputProps };
