/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Email_Encryption_StarttlsInputs */



/**
* | output |
* | --- |
* | "STARTTLS" |
*
* @param {Email_Encryption_StarttlsInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const email_encryption_starttls = /** @type {((inputs?: Email_Encryption_StarttlsInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Email_Encryption_StarttlsInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("STARTTLS")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("STARTTLS")
	return /** @type {LocalizedString} */ ("STARTTLS")
});