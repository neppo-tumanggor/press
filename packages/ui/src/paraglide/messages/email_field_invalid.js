/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Email_Field_InvalidInputs */



/**
* | output |
* | --- |
* | "Check this value." |
*
* @param {Email_Field_InvalidInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const email_field_invalid = /** @type {((inputs?: Email_Field_InvalidInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Email_Field_InvalidInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Periksa nilai ini.")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("请检查此值。")
	return /** @type {LocalizedString} */ ("Check this value.")
});