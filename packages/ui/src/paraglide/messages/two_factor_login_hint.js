/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Two_Factor_Login_HintInputs */



/**
* | output |
* | --- |
* | "Open your authenticator app and enter the 6-digit code." |
*
* @param {Two_Factor_Login_HintInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const two_factor_login_hint = /** @type {((inputs?: Two_Factor_Login_HintInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Two_Factor_Login_HintInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Buka aplikasi autentikator Anda dan masukkan kode 6 digit.")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("打开身份验证器应用并输入 6 位验证码。")
	return /** @type {LocalizedString} */ ("Open your authenticator app and enter the 6-digit code.")
});