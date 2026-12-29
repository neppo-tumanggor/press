/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Email_Encryption_TlsInputs */



/**
* | output |
* | --- |
* | "TLS" |
*
* @param {Email_Encryption_TlsInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const email_encryption_tls = /** @type {((inputs?: Email_Encryption_TlsInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Email_Encryption_TlsInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("TLS")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("TLS")
	return /** @type {LocalizedString} */ ("TLS")
});