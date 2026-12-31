/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Security_Require_Two_FactorInputs */



/**
* | output |
* | --- |
* | "Require two-step verification for all users" |
*
* @param {Security_Require_Two_FactorInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const security_require_two_factor = /** @type {((inputs?: Security_Require_Two_FactorInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Security_Require_Two_FactorInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Wajibkan verifikasi dua langkah untuk semua pengguna")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("要求所有用户使用两步验证")
	return /** @type {LocalizedString} */ ("Require two-step verification for all users")
});