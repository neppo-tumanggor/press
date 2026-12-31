/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Two_Factor_Disable_HintInputs */



/**
* | output |
* | --- |
* | "Enter your password and a code to turn it off." |
*
* @param {Two_Factor_Disable_HintInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const two_factor_disable_hint = /** @type {((inputs?: Two_Factor_Disable_HintInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Two_Factor_Disable_HintInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Masukkan kata sandi dan kode untuk mematikannya.")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("输入密码和验证码以关闭。")
	return /** @type {LocalizedString} */ ("Enter your password and a code to turn it off.")
});