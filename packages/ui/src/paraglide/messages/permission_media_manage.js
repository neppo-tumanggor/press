/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Permission_Media_ManageInputs */



/**
* | output |
* | --- |
* | "Manage media" |
*
* @param {Permission_Media_ManageInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const permission_media_manage = /** @type {((inputs?: Permission_Media_ManageInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Permission_Media_ManageInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Kelola media")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("管理媒体")
	return /** @type {LocalizedString} */ ("Manage media")
});