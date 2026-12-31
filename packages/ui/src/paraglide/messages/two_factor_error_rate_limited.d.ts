/**
* | output |
* | --- |
* | "Too many failed attempts. Try again in 15 minutes." |
*
*/
export const two_factor_error_rate_limited: ((inputs?: Two_Factor_Error_Rate_LimitedInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import("../runtime.js").MessageMetadata<Two_Factor_Error_Rate_LimitedInputs, { locale?: "en" | "id" | "zh-CN" }, {}>;
export type LocalizedString = import("../runtime.js").LocalizedString;
export type Two_Factor_Error_Rate_LimitedInputs = {};
