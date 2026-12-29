/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Email_Encryption_NoneInputs */



/**
* | output |
* | --- |
* | "None" |
*
* @param {Email_Encryption_NoneInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const email_encryption_none = /** @type {((inputs?: Email_Encryption_NoneInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Email_Encryption_NoneInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Tanpa enkripsi")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("无")
	return /** @type {LocalizedString} */ ("None")
});