/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Two_Factor_Error_LoadInputs */



/**
* | output |
* | --- |
* | "Could not load two-step verification." |
*
* @param {Two_Factor_Error_LoadInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const two_factor_error_load = /** @type {((inputs?: Two_Factor_Error_LoadInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Two_Factor_Error_LoadInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Status verifikasi dua langkah belum dapat dimuat.")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("无法加载两步验证状态。")
	return /** @type {LocalizedString} */ ("Could not load two-step verification.")
});