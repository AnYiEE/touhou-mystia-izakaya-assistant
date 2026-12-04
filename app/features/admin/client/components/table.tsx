'use client';

import { cn } from '@heroui/theme';
import { type ComponentProps, type PropsWithChildren, memo } from 'react';

import { useDesignPreferences } from '@/design/preferences/DesignPreferencesContext';

import AdminLink from '@/features/admin/client/components/link';

interface IAdminEntityCellProps {
	className?: string;
	description?: ReactNodeWithoutBoolean;
	href?: string;
	id: ReactNodeWithoutBoolean;
	onPress?: ComponentProps<typeof AdminLink>['onPress'] | undefined;
	title: ReactNodeWithoutBoolean;
}

export const AdminEntityCell = memo<IAdminEntityCellProps>(
	function AdminEntityCell({
		className,
		description,
		href,
		id,
		onPress,
		title,
	}) {
		const content = (
			<>
				<p className="truncate text-small font-medium leading-5 text-foreground-800 transition-colors group-hover:text-primary motion-reduce:transition-none">
					{title}
				</p>
				{description !== undefined && (
					<p className="truncate text-tiny leading-5 text-foreground-500">
						{description}
					</p>
				)}
				<p className="truncate font-mono text-[0.7rem] leading-4 text-foreground-400">
					{id}
				</p>
			</>
		);

		if (href !== undefined) {
			return (
				<AdminLink
					animationUnderline={false}
					className={cn(
						'group block min-w-0 max-w-80 rounded-small text-foreground-600',
						className
					)}
					color="foreground"
					href={href}
					{...(onPress === undefined ? {} : { onPress })}
				>
					{content}
				</AdminLink>
			);
		}

		return (
			<div className={cn('min-w-0 max-w-80', className)}>{content}</div>
		);
	}
);

interface IAdminTableActionLinkProps extends PropsWithChildren<object> {
	href: string;
	onPress?: ComponentProps<typeof AdminLink>['onPress'] | undefined;
}

export const AdminTableActionLink = memo<IAdminTableActionLinkProps>(
	function AdminTableActionLink({ children, href, onPress }) {
		return (
			<AdminLink
				animationUnderline={false}
				className="inline-flex h-8 min-h-8 items-center rounded-small px-2 text-small text-primary-600 transition-colors hover:bg-primary/15 active:bg-primary/15 motion-reduce:transition-none dark:text-primary"
				href={href}
				{...(onPress === undefined ? {} : { onPress })}
			>
				{children}
			</AdminLink>
		);
	}
);

interface IAdminTableActionGroupProps extends PropsWithChildren<object> {}

export const AdminTableActionGroup = memo<IAdminTableActionGroupProps>(
	function AdminTableActionGroup({ children }) {
		return (
			<div className="flex flex-nowrap items-center justify-end gap-2">
				{children}
			</div>
		);
	}
);

interface IAdminTableEntityLinkProps extends PropsWithChildren<object> {
	href: string;
	onPress?: ComponentProps<typeof AdminLink>['onPress'] | undefined;
}

export const AdminTableEntityLink = memo<IAdminTableEntityLinkProps>(
	function AdminTableEntityLink({ children, href, onPress }) {
		return (
			<AdminLink
				animationUnderline={false}
				className="inline-block max-w-full break-all rounded-small font-mono text-tiny leading-5 text-foreground-600 transition-colors hover:text-primary motion-reduce:transition-none"
				color="foreground"
				href={href}
				{...(onPress === undefined ? {} : { onPress })}
			>
				{children}
			</AdminLink>
		);
	}
);

interface IAdminTableProps extends PropsWithChildren<
	Pick<HTMLDivElementAttributes, 'className'>
> {
	tableClassName?: string;
}

export const AdminTable = memo<IAdminTableProps>(function AdminTable({
	children,
	className,
	tableClassName,
}) {
	const { isHighAppearance } = useDesignPreferences();

	return (
		<div
			className={cn(
				'min-w-0 max-w-full overflow-x-auto rounded-small border border-default-200/80',
				isHighAppearance
					? 'bg-content1/40 backdrop-blur'
					: 'bg-default-50/50 dark:bg-default-100/10',
				className
			)}
		>
			<table
				className={cn(
					'w-max min-w-full text-left text-small',
					tableClassName
				)}
			>
				{children}
			</table>
		</div>
	);
});

interface IAdminTableHeaderProps extends PropsWithChildren<object> {}

export const AdminTableHeader = memo<IAdminTableHeaderProps>(
	function AdminTableHeader({ children }) {
		return (
			<thead className="bg-default-100/70 text-tiny font-medium uppercase text-foreground-500 dark:bg-default-50/10">
				{children}
			</thead>
		);
	}
);

interface IAdminTableHeaderRowProps extends PropsWithChildren<object> {}

export const AdminTableHeaderRow = memo<IAdminTableHeaderRowProps>(
	function AdminTableHeaderRow({ children }) {
		return (
			<tr className="border-0 hover:bg-transparent dark:hover:bg-transparent">
				{children}
			</tr>
		);
	}
);

interface IAdminTableRowProps extends PropsWithChildren<object> {
	className?: string;
}

export const AdminTableRow = memo<IAdminTableRowProps>(function AdminTableRow({
	children,
	className,
}) {
	return (
		<tr
			className={cn(
				'border-t border-default-200/70 transition-colors hover:bg-default-100/60 motion-reduce:transition-none dark:hover:bg-default-50/10',
				className
			)}
		>
			{children}
		</tr>
	);
});

interface IAdminTableCellProps extends PropsWithChildren<object> {
	align?: 'middle' | 'top';
	className?: string;
	isNowrap?: boolean;
}

export const AdminTableHeadCell = memo<IAdminTableCellProps>(
	function AdminTableHeadCell({ children, className }) {
		return (
			<th
				className={cn(
					'whitespace-nowrap px-4 py-3 font-medium',
					className
				)}
			>
				{children}
			</th>
		);
	}
);

export const AdminTableCell = memo<IAdminTableCellProps>(
	function AdminTableCell({
		align = 'middle',
		children,
		className,
		isNowrap,
	}) {
		return (
			<td
				className={cn(
					'px-4 py-3',
					align === 'top' ? 'align-top' : 'align-middle',
					isNowrap && 'whitespace-nowrap',
					className
				)}
			>
				{children}
			</td>
		);
	}
);
