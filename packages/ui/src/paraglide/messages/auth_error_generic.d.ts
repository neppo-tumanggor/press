/**
* | output |
* | --- |
* | "Something went wrong. Please try again." |
*
*/
export const auth_error_generic: ((inputs?: Auth_Error_GenericInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import("../runtime.js").MessageMetadata<Auth_Error_GenericInputs, { locale?: "en" | "id" | "zh-CN" }, {}>;
export type LocalizedString = import("../runtime.js").LocalizedString;
export type Auth_Error_GenericInputs = {};
