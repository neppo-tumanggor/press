/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Email_Password_ClearInputs */



/**
* | output |
* | --- |
* | "Clear saved password" |
*
* @param {Email_Password_ClearInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const email_password_clear = /** @type {((inputs?: Email_Password_ClearInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Email_Password_ClearInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Hapus kata sandi tersimpan")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("清除已保存的密码")
	return /** @type {LocalizedString} */ ("Clear saved password")
});