/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Two_Factor_Recovery_DoneInputs */



/**
* | output |
* | --- |
* | "I have saved these codes" |
*
* @param {Two_Factor_Recovery_DoneInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const two_factor_recovery_done = /** @type {((inputs?: Two_Factor_Recovery_DoneInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Two_Factor_Recovery_DoneInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Saya sudah menyimpan kode ini")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("我已保存这些恢复码")
	return /** @type {LocalizedString} */ ("I have saved these codes")
});