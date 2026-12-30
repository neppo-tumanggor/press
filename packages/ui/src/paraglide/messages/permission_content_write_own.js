/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Permission_Content_Write_OwnInputs */



/**
* | output |
* | --- |
* | "Write own content" |
*
* @param {Permission_Content_Write_OwnInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const permission_content_write_own = /** @type {((inputs?: Permission_Content_Write_OwnInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Permission_Content_Write_OwnInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Tulis konten sendiri")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("编写自己的内容")
	return /** @type {LocalizedString} */ ("Write own content")
});