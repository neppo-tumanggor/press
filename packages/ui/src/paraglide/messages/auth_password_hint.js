/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Auth_Password_HintInputs */



/**
* | output |
* | --- |
* | "Use at least 10 characters." |
*
* @param {Auth_Password_HintInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const auth_password_hint = /** @type {((inputs?: Auth_Password_HintInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Auth_Password_HintInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Gunakan minimal 10 karakter.")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("请使用至少 10 个字符。")
	return /** @type {LocalizedString} */ ("Use at least 10 characters.")
});