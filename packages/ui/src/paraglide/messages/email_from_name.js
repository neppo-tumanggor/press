/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Email_From_NameInputs */



/**
* | output |
* | --- |
* | "From name" |
*
* @param {Email_From_NameInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const email_from_name = /** @type {((inputs?: Email_From_NameInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Email_From_NameInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Nama pengirim")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("发件人名称")
	return /** @type {LocalizedString} */ ("From name")
});