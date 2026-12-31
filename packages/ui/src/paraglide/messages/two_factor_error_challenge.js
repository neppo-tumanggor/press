/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Two_Factor_Error_ChallengeInputs */



/**
* | output |
* | --- |
* | "Your verification session has expired. Sign in again." |
*
* @param {Two_Factor_Error_ChallengeInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const two_factor_error_challenge = /** @type {((inputs?: Two_Factor_Error_ChallengeInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Two_Factor_Error_ChallengeInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Sesi verifikasi kedaluwarsa. Silakan masuk lagi.")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("验证会话已过期，请重新登录。")
	return /** @type {LocalizedString} */ ("Your verification session has expired. Sign in again.")
});