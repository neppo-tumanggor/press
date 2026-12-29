/**
* | output |
* | --- |
* | "Your password has been updated. You can sign in now." |
*
*/
export const auth_reset_done: ((inputs?: Auth_Reset_DoneInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import("../runtime.js").MessageMetadata<Auth_Reset_DoneInputs, { locale?: "en" | "id" | "zh-CN" }, {}>;
export type LocalizedString = import("../runtime.js").LocalizedString;
export type Auth_Reset_DoneInputs = {};
