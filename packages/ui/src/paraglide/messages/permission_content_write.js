/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Permission_Content_WriteInputs */



/**
* | output |
* | --- |
* | "Write all content" |
*
* @param {Permission_Content_WriteInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const permission_content_write = /** @type {((inputs?: Permission_Content_WriteInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Permission_Content_WriteInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Tulis semua konten")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("编写所有内容")
	return /** @type {LocalizedString} */ ("Write all content")
});