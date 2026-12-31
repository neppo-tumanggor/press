/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Two_Factor_Error_CredentialsInputs */



/**
* | output |
* | --- |
* | "The password is not correct." |
*
* @param {Two_Factor_Error_CredentialsInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const two_factor_error_credentials = /** @type {((inputs?: Two_Factor_Error_CredentialsInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Two_Factor_Error_CredentialsInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Kata sandi tidak benar.")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("密码不正确。")
	return /** @type {LocalizedString} */ ("The password is not correct.")
});