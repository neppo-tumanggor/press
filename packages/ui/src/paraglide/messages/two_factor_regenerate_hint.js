/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Two_Factor_Regenerate_HintInputs */



/**
* | output |
* | --- |
* | "Enter your password to replace all recovery codes." |
*
* @param {Two_Factor_Regenerate_HintInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const two_factor_regenerate_hint = /** @type {((inputs?: Two_Factor_Regenerate_HintInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Two_Factor_Regenerate_HintInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Masukkan kata sandi Anda untuk mengganti semua kode pemulihan.")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("输入密码以替换所有恢复码。")
	return /** @type {LocalizedString} */ ("Enter your password to replace all recovery codes.")
});