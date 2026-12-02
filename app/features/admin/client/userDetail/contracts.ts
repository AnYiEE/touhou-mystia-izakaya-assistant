export type TAdminUserDetailConfirmAction =
	| 'clear-data'
	| 'delete-sessions'
	| 'disable'
	| 'email-verification-bypass'
	| 'email-verification-revoke'
	| 'email-verification-revoke-bypass'
	| 'email-verification-validate'
	| 'revoke-all-sso'
	| `revoke-sso:${string}`
	| null;
