/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Users_Error_Email_TakenInputs */



/**
* | output |
* | --- |
* | "An account with this email already exists." |
*
* @param {Users_Error_Email_TakenInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const users_error_email_taken = /** @type {((inputs?: Users_Error_Email_TakenInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Users_Error_Email_TakenInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Akun dengan email ini sudah terdaftar.")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("该邮箱已被注册。")
	return /** @type {LocalizedString} */ ("An account with this email already exists.")
});