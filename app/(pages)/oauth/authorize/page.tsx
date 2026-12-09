import OAuthAuthorizePageContent from '@/features/account/oauth/authorize/server/AuthorizePageContent';
import { type TOAuthAuthorizeSearchParams } from '@/features/account/oauth/authorize/server/initialData';

export const dynamic = 'force-dynamic';

export default function OAuthAuthorizePage({
	searchParams,
}: {
	searchParams: Promise<TOAuthAuthorizeSearchParams>;
}) {
	return <OAuthAuthorizePageContent searchParams={searchParams} />;
}
