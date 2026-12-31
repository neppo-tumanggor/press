/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Two_Factor_Status_OffInputs */



/**
* | output |
* | --- |
* | "Two-step verification is off." |
*
* @param {Two_Factor_Status_OffInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const two_factor_status_off = /** @type {((inputs?: Two_Factor_Status_OffInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Two_Factor_Status_OffInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Verifikasi dua langkah nonaktif.")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("两步验证未开启。")
	return /** @type {LocalizedString} */ ("Two-step verification is off.")
});