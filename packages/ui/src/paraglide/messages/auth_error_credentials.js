/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Auth_Error_CredentialsInputs */



/**
* | output |
* | --- |
* | "Email or password is not valid." |
*
* @param {Auth_Error_CredentialsInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const auth_error_credentials = /** @type {((inputs?: Auth_Error_CredentialsInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Auth_Error_CredentialsInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Email atau kata sandi tidak cocok.")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("邮箱或密码无效。")
	return /** @type {LocalizedString} */ ("Email or password is not valid.")
});