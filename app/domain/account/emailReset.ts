export const CLEARED_VERIFIED_EMAIL = {
	email: null,
	email_normalized: null,
	email_verified_at: null,
	password_reset_email_normalized: null,
	password_reset_expires_at: null,
	password_reset_requested_at: null,
	password_reset_token_hash: null,
} as const;

export const CLEARED_PENDING_EMAIL = {
	email_pending: null,
	email_pending_normalized: null,
	email_token_hash: null,
	email_token_invalidated_reason: null,
	email_token_state: null,
	email_token_updated_at: null,
} as const;
