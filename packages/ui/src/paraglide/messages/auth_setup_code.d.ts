/**
* | output |
* | --- |
* | "Setup code" |
*
*/
export const auth_setup_code: ((inputs?: Auth_Setup_CodeInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import("../runtime.js").MessageMetadata<Auth_Setup_CodeInputs, { locale?: "en" | "id" | "zh-CN" }, {}>;
export type LocalizedString = import("../runtime.js").LocalizedString;
export type Auth_Setup_CodeInputs = {};
