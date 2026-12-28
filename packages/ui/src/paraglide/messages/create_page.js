/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Create_PageInputs */



/**
* | output |
* | --- |
* | "Create a page" |
*
* @param {Create_PageInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const create_page = /** @type {((inputs?: Create_PageInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Create_PageInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Buat halaman")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("创建页面")
	return /** @type {LocalizedString} */ ("Create a page")
});