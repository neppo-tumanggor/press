/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Permission_Content_Publish_OwnInputs */



/**
* | output |
* | --- |
* | "Publish own content" |
*
* @param {Permission_Content_Publish_OwnInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const permission_content_publish_own = /** @type {((inputs?: Permission_Content_Publish_OwnInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Permission_Content_Publish_OwnInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Terbitkan konten sendiri")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("发布自己的内容")
	return /** @type {LocalizedString} */ ("Publish own content")
});