/**
* | output |
* | --- |
* | "Your verification session has expired. Sign in again." |
*
*/
export const two_factor_error_challenge: ((inputs?: Two_Factor_Error_ChallengeInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import("../runtime.js").MessageMetadata<Two_Factor_Error_ChallengeInputs, { locale?: "en" | "id" | "zh-CN" }, {}>;
export type LocalizedString = import("../runtime.js").LocalizedString;
export type Two_Factor_Error_ChallengeInputs = {};
