import PasswordResetUnavailablePageContent from '@/features/account/passwordReset/client/PasswordResetUnavailablePageContent';

export const dynamic = 'force-static';

export default function OfflinePasswordResetConfirmPage() {
	return <PasswordResetUnavailablePageContent isOffline />;
}
