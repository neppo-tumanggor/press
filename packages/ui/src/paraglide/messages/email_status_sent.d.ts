/**
* | output |
* | --- |
* | "Last email sent." |
*
*/
export const email_status_sent: ((inputs?: Email_Status_SentInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import("../runtime.js").MessageMetadata<Email_Status_SentInputs, { locale?: "en" | "id" | "zh-CN" }, {}>;
export type LocalizedString = import("../runtime.js").LocalizedString;
export type Email_Status_SentInputs = {};
