/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Two_Factor_CopiedInputs */



/**
* | output |
* | --- |
* | "Copied." |
*
* @param {Two_Factor_CopiedInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const two_factor_copied = /** @type {((inputs?: Two_Factor_CopiedInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Two_Factor_CopiedInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Disalin.")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("已复制。")
	return /** @type {LocalizedString} */ ("Copied.")
});