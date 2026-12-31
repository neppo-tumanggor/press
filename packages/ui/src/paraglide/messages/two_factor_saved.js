/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Two_Factor_SavedInputs */



/**
* | output |
* | --- |
* | "Two-step verification updated." |
*
* @param {Two_Factor_SavedInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const two_factor_saved = /** @type {((inputs?: Two_Factor_SavedInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Two_Factor_SavedInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Verifikasi dua langkah diperbarui.")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("两步验证已更新。")
	return /** @type {LocalizedString} */ ("Two-step verification updated.")
});