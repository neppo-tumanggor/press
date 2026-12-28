/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Empty_TitleInputs */



/**
* | output |
* | --- |
* | "Nothing here yet" |
*
* @param {Empty_TitleInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const empty_title = /** @type {((inputs?: Empty_TitleInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Empty_TitleInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Belum ada apa pun di sini")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("这里还没有内容")
	return /** @type {LocalizedString} */ ("Nothing here yet")
});