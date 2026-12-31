/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Two_Factor_DisableInputs */



/**
* | output |
* | --- |
* | "Turn off two-step verification" |
*
* @param {Two_Factor_DisableInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const two_factor_disable = /** @type {((inputs?: Two_Factor_DisableInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Two_Factor_DisableInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Matikan verifikasi dua langkah")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("关闭两步验证")
	return /** @type {LocalizedString} */ ("Turn off two-step verification")
});