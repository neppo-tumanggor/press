/**
* | output |
* | --- |
* | "If an active account matches that email, a reset link has been queued." |
*
*/
export const auth_reset_requested: ((inputs?: Auth_Reset_RequestedInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import("../runtime.js").MessageMetadata<Auth_Reset_RequestedInputs, { locale?: "en" | "id" | "zh-CN" }, {}>;
export type LocalizedString = import("../runtime.js").LocalizedString;
export type Auth_Reset_RequestedInputs = {};
