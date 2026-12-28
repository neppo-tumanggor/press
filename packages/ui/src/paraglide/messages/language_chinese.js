/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Language_ChineseInputs */



/**
* | output |
* | --- |
* | "简体中文" |
*
* @param {Language_ChineseInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const language_chinese = /** @type {((inputs?: Language_ChineseInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Language_ChineseInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("简体中文")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("简体中文")
	return /** @type {LocalizedString} */ ("简体中文")
});