/**
* | output |
* | --- |
* | "Set up two-step verification" |
*
*/
export const two_factor_setup_start: ((inputs?: Two_Factor_Setup_StartInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import("../runtime.js").MessageMetadata<Two_Factor_Setup_StartInputs, { locale?: "en" | "id" | "zh-CN" }, {}>;
export type LocalizedString = import("../runtime.js").LocalizedString;
export type Two_Factor_Setup_StartInputs = {};
