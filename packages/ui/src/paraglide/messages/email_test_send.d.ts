/**
* | output |
* | --- |
* | "Send test email" |
*
*/
export const email_test_send: ((inputs?: Email_Test_SendInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import("../runtime.js").MessageMetadata<Email_Test_SendInputs, { locale?: "en" | "id" | "zh-CN" }, {}>;
export type LocalizedString = import("../runtime.js").LocalizedString;
export type Email_Test_SendInputs = {};
