/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Language_IndonesianInputs */



/**
* | output |
* | --- |
* | "Bahasa Indonesia" |
*
* @param {Language_IndonesianInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const language_indonesian = /** @type {((inputs?: Language_IndonesianInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Language_IndonesianInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Bahasa Indonesia")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("Bahasa Indonesia")
	return /** @type {LocalizedString} */ ("Bahasa Indonesia")
});