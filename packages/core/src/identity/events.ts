// Outbox event types published by core/identity. Payloads carry IDs only, never personal data.
export const USER_LOGGED_IN = "identity.user_logged_in";
export const ROLE_CHANGED = "identity.role_changed";
