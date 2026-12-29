/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Email_From_AddressInputs */



/**
* | output |
* | --- |
* | "From address" |
*
* @param {Email_From_AddressInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const email_from_address = /** @type {((inputs?: Email_From_AddressInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Email_From_AddressInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Alamat pengirim")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("发件人地址")
	return /** @type {LocalizedString} */ ("From address")
});