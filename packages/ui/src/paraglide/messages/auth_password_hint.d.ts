/**
* | output |
* | --- |
* | "Use at least 10 characters." |
*
*/
export const auth_password_hint: ((inputs?: Auth_Password_HintInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import("../runtime.js").MessageMetadata<Auth_Password_HintInputs, { locale?: "en" | "id" | "zh-CN" }, {}>;
export type LocalizedString = import("../runtime.js").LocalizedString;
export type Auth_Password_HintInputs = {};
