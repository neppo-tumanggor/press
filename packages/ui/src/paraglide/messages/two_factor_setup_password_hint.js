/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Two_Factor_Setup_Password_HintInputs */



/**
* | output |
* | --- |
* | "Enter your password to start setup." |
*
* @param {Two_Factor_Setup_Password_HintInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const two_factor_setup_password_hint = /** @type {((inputs?: Two_Factor_Setup_Password_HintInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Two_Factor_Setup_Password_HintInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Masukkan kata sandi Anda untuk memulai penyiapan.")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("输入密码以开始设置。")
	return /** @type {LocalizedString} */ ("Enter your password to start setup.")
});