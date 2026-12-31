/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Two_Factor_TitleInputs */



/**
* | output |
* | --- |
* | "Two-step verification" |
*
* @param {Two_Factor_TitleInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const two_factor_title = /** @type {((inputs?: Two_Factor_TitleInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Two_Factor_TitleInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Verifikasi dua langkah")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("两步验证")
	return /** @type {LocalizedString} */ ("Two-step verification")
});