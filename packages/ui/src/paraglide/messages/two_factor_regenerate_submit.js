/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Two_Factor_Regenerate_SubmitInputs */



/**
* | output |
* | --- |
* | "Create codes" |
*
* @param {Two_Factor_Regenerate_SubmitInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const two_factor_regenerate_submit = /** @type {((inputs?: Two_Factor_Regenerate_SubmitInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Two_Factor_Regenerate_SubmitInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Buat kode")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("生成恢复码")
	return /** @type {LocalizedString} */ ("Create codes")
});