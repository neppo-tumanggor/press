/**
* | output |
* | --- |
* | "This site requires two-step verification." |
*
*/
export const two_factor_required: ((inputs?: Two_Factor_RequiredInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import("../runtime.js").MessageMetadata<Two_Factor_RequiredInputs, { locale?: "en" | "id" | "zh-CN" }, {}>;
export type LocalizedString = import("../runtime.js").LocalizedString;
export type Two_Factor_RequiredInputs = {};
