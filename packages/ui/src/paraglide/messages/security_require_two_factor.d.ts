/**
* | output |
* | --- |
* | "Require two-step verification for all users" |
*
*/
export const security_require_two_factor: ((inputs?: Security_Require_Two_FactorInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import("../runtime.js").MessageMetadata<Security_Require_Two_FactorInputs, { locale?: "en" | "id" | "zh-CN" }, {}>;
export type LocalizedString = import("../runtime.js").LocalizedString;
export type Security_Require_Two_FactorInputs = {};
