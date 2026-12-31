/**
* | output |
* | --- |
* | "{count} recovery codes left." |
*
*/
export const two_factor_recovery_remaining: ((inputs: Two_Factor_Recovery_RemainingInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import("../runtime.js").MessageMetadata<Two_Factor_Recovery_RemainingInputs, { locale?: "en" | "id" | "zh-CN" }, {}>;
export type LocalizedString = import("../runtime.js").LocalizedString;
export type Two_Factor_Recovery_RemainingInputs = { count: NonNullable<unknown> };
