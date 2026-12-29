/**
* | output |
* | --- |
* | "Email or password is not valid." |
*
*/
export const auth_error_credentials: ((inputs?: Auth_Error_CredentialsInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import("../runtime.js").MessageMetadata<Auth_Error_CredentialsInputs, { locale?: "en" | "id" | "zh-CN" }, {}>;
export type LocalizedString = import("../runtime.js").LocalizedString;
export type Auth_Error_CredentialsInputs = {};
