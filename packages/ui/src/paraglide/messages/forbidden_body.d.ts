/**
* | output |
* | --- |
* | "Your role does not have permission to open this page." |
*
*/
export const forbidden_body: ((inputs?: Forbidden_BodyInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import("../runtime.js").MessageMetadata<Forbidden_BodyInputs, { locale?: "en" | "id" | "zh-CN" }, {}>;
export type LocalizedString = import("../runtime.js").LocalizedString;
export type Forbidden_BodyInputs = {};
