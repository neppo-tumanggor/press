/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Two_Factor_Code_LabelInputs */



/**
* | output |
* | --- |
* | "6-digit code" |
*
* @param {Two_Factor_Code_LabelInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const two_factor_code_label = /** @type {((inputs?: Two_Factor_Code_LabelInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Two_Factor_Code_LabelInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Kode 6 digit")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("6 位验证码")
	return /** @type {LocalizedString} */ ("6-digit code")
});