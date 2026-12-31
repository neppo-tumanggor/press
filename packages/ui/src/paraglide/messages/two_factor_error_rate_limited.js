/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Two_Factor_Error_Rate_LimitedInputs */



/**
* | output |
* | --- |
* | "Too many failed attempts. Try again in 15 minutes." |
*
* @param {Two_Factor_Error_Rate_LimitedInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const two_factor_error_rate_limited = /** @type {((inputs?: Two_Factor_Error_Rate_LimitedInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Two_Factor_Error_Rate_LimitedInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Terlalu banyak percobaan gagal. Coba lagi dalam 15 menit.")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("失败次数过多，请在 15 分钟后再试。")
	return /** @type {LocalizedString} */ ("Too many failed attempts. Try again in 15 minutes.")
});