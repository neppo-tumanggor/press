/**
* | output |
* | --- |
* | "Updated: {time}" |
*
*/
export const email_status_updated: ((inputs: Email_Status_UpdatedInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import("../runtime.js").MessageMetadata<Email_Status_UpdatedInputs, { locale?: "en" | "id" | "zh-CN" }, {}>;
export type LocalizedString = import("../runtime.js").LocalizedString;
export type Email_Status_UpdatedInputs = { time: NonNullable<unknown> };
