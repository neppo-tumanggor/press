/**
* | output |
* | --- |
* | "Authenticator code" |
*
*/
export const two_factor_code_method_totp: ((inputs?: Two_Factor_Code_Method_TotpInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import("../runtime.js").MessageMetadata<Two_Factor_Code_Method_TotpInputs, { locale?: "en" | "id" | "zh-CN" }, {}>;
export type LocalizedString = import("../runtime.js").LocalizedString;
export type Two_Factor_Code_Method_TotpInputs = {};
