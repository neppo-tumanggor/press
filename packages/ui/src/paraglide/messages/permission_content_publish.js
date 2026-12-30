/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Permission_Content_PublishInputs */



/**
* | output |
* | --- |
* | "Publish all content" |
*
* @param {Permission_Content_PublishInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const permission_content_publish = /** @type {((inputs?: Permission_Content_PublishInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Permission_Content_PublishInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Terbitkan semua konten")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("发布所有内容")
	return /** @type {LocalizedString} */ ("Publish all content")
});