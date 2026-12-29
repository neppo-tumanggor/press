/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Auth_Error_Rate_LimitedInputs */



/**
* | output |
* | --- |
* | "Too many failed sign-in attempts. Try again in 15 minutes." |
*
* @param {Auth_Error_Rate_LimitedInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const auth_error_rate_limited = /** @type {((inputs?: Auth_Error_Rate_LimitedInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Auth_Error_Rate_LimitedInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Terlalu banyak percobaan masuk yang gagal. Coba lagi dalam 15 menit.")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("登录失败次数过多，请在 15 分钟后再试。")
	return /** @type {LocalizedString} */ ("Too many failed sign-in attempts. Try again in 15 minutes.")
});