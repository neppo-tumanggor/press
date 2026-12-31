/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Two_Factor_Setup_PasswordInputs */



/**
* | output |
* | --- |
* | "Confirm your password" |
*
* @param {Two_Factor_Setup_PasswordInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const two_factor_setup_password = /** @type {((inputs?: Two_Factor_Setup_PasswordInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Two_Factor_Setup_PasswordInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Konfirmasi kata sandi Anda")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("确认您的密码")
	return /** @type {LocalizedString} */ ("Confirm your password")
});