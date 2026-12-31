/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Two_Factor_Login_TitleInputs */



/**
* | output |
* | --- |
* | "Enter your verification code" |
*
* @param {Two_Factor_Login_TitleInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const two_factor_login_title = /** @type {((inputs?: Two_Factor_Login_TitleInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Two_Factor_Login_TitleInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Masukkan kode verifikasi")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("输入验证码")
	return /** @type {LocalizedString} */ ("Enter your verification code")
});