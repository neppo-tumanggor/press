/**
* | output |
* | --- |
* | "Too many failed sign-in attempts. Try again in 15 minutes." |
*
*/
export const auth_error_rate_limited: ((inputs?: Auth_Error_Rate_LimitedInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import("../runtime.js").MessageMetadata<Auth_Error_Rate_LimitedInputs, { locale?: "en" | "id" | "zh-CN" }, {}>;
export type LocalizedString = import("../runtime.js").LocalizedString;
export type Auth_Error_Rate_LimitedInputs = {};
