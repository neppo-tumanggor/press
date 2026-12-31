/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Two_Factor_Setup_SubmitInputs */



/**
* | output |
* | --- |
* | "Continue" |
*
* @param {Two_Factor_Setup_SubmitInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const two_factor_setup_submit = /** @type {((inputs?: Two_Factor_Setup_SubmitInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Two_Factor_Setup_SubmitInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Lanjutkan")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("继续")
	return /** @type {LocalizedString} */ ("Continue")
});