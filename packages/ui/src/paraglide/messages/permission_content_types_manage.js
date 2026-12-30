/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Permission_Content_Types_ManageInputs */



/**
* | output |
* | --- |
* | "Manage content types" |
*
* @param {Permission_Content_Types_ManageInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const permission_content_types_manage = /** @type {((inputs?: Permission_Content_Types_ManageInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Permission_Content_Types_ManageInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Kelola jenis konten")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("管理内容类型")
	return /** @type {LocalizedString} */ ("Manage content types")
});