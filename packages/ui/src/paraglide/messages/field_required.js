/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Field_RequiredInputs */



/**
* | output |
* | --- |
* | "Fill in this field." |
*
* @param {Field_RequiredInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const field_required = /** @type {((inputs?: Field_RequiredInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Field_RequiredInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Isi kolom ini.")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("请填写此栏。")
	return /** @type {LocalizedString} */ ("Fill in this field.")
});