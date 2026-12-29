/**
* | output |
* | --- |
* | "Error code: {code}" |
*
*/
export const email_status_error_code: ((inputs: Email_Status_Error_CodeInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import("../runtime.js").MessageMetadata<Email_Status_Error_CodeInputs, { locale?: "en" | "id" | "zh-CN" }, {}>;
export type LocalizedString = import("../runtime.js").LocalizedString;
export type Email_Status_Error_CodeInputs = { code: NonNullable<unknown> };
