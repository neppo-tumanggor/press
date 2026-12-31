/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Two_Factor_Login_Use_TotpInputs */



/**
* | output |
* | --- |
* | "Use authenticator code" |
*
* @param {Two_Factor_Login_Use_TotpInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const two_factor_login_use_totp = /** @type {((inputs?: Two_Factor_Login_Use_TotpInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Two_Factor_Login_Use_TotpInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Gunakan kode autentikator")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("使用身份验证器验证码")
	return /** @type {LocalizedString} */ ("Use authenticator code")
});