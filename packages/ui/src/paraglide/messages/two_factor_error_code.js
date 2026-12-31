/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Two_Factor_Error_CodeInputs */



/**
* | output |
* | --- |
* | "The code is not valid. Try again." |
*
* @param {Two_Factor_Error_CodeInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const two_factor_error_code = /** @type {((inputs?: Two_Factor_Error_CodeInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Two_Factor_Error_CodeInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Kode tidak sah. Coba lagi.")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("验证码无效，请重试。")
	return /** @type {LocalizedString} */ ("The code is not valid. Try again.")
});