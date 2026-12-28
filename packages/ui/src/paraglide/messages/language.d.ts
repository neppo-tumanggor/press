/**
* | output |
* | --- |
* | "Language" |
*
*/
export const language: ((inputs?: LanguageInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import("../runtime.js").MessageMetadata<LanguageInputs, { locale?: "en" | "id" | "zh-CN" }, {}>;
export type LocalizedString = import("../runtime.js").LocalizedString;
export type LanguageInputs = {};
