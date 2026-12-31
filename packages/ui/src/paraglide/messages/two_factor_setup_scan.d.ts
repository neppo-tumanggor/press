/**
* | output |
* | --- |
* | "Add this key to your authenticator app, then enter the 6-digit code." |
*
*/
export const two_factor_setup_scan: ((inputs?: Two_Factor_Setup_ScanInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import("../runtime.js").MessageMetadata<Two_Factor_Setup_ScanInputs, { locale?: "en" | "id" | "zh-CN" }, {}>;
export type LocalizedString = import("../runtime.js").LocalizedString;
export type Two_Factor_Setup_ScanInputs = {};
