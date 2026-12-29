/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Email_UsernameInputs */



/**
* | output |
* | --- |
* | "Username" |
*
* @param {Email_UsernameInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const email_username = /** @type {((inputs?: Email_UsernameInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Email_UsernameInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Nama pengguna")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("用户名")
	return /** @type {LocalizedString} */ ("Username")
});