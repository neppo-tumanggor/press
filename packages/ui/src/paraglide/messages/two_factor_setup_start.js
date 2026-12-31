/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Two_Factor_Setup_StartInputs */



/**
* | output |
* | --- |
* | "Set up two-step verification" |
*
* @param {Two_Factor_Setup_StartInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const two_factor_setup_start = /** @type {((inputs?: Two_Factor_Setup_StartInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Two_Factor_Setup_StartInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Siapkan verifikasi dua langkah")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("设置两步验证")
	return /** @type {LocalizedString} */ ("Set up two-step verification")
});