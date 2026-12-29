/**
* | output |
* | --- |
* | "A password is saved. Leave blank to keep it." |
*
*/
export const email_password_saved: ((inputs?: Email_Password_SavedInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import("../runtime.js").MessageMetadata<Email_Password_SavedInputs, { locale?: "en" | "id" | "zh-CN" }, {}>;
export type LocalizedString = import("../runtime.js").LocalizedString;
export type Email_Password_SavedInputs = {};
