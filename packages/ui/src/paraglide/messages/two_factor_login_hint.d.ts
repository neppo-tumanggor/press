/**
* | output |
* | --- |
* | "Open your authenticator app and enter the 6-digit code." |
*
*/
export const two_factor_login_hint: ((inputs?: Two_Factor_Login_HintInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import("../runtime.js").MessageMetadata<Two_Factor_Login_HintInputs, { locale?: "en" | "id" | "zh-CN" }, {}>;
export type LocalizedString = import("../runtime.js").LocalizedString;
export type Two_Factor_Login_HintInputs = {};
