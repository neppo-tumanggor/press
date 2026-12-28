/**
* | output |
* | --- |
* | "Appearance" |
*
*/
export const theme: ((inputs?: ThemeInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import("../runtime.js").MessageMetadata<ThemeInputs, { locale?: "en" | "id" | "zh-CN" }, {}>;
export type LocalizedString = import("../runtime.js").LocalizedString;
export type ThemeInputs = {};
