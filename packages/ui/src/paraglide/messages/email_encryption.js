/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Email_EncryptionInputs */



/**
* | output |
* | --- |
* | "Encryption" |
*
* @param {Email_EncryptionInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const email_encryption = /** @type {((inputs?: Email_EncryptionInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Email_EncryptionInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Enkripsi")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("加密方式")
	return /** @type {LocalizedString} */ ("Encryption")
});