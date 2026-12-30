/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Permission_Group_SiteInputs */



/**
* | output |
* | --- |
* | "Site" |
*
* @param {Permission_Group_SiteInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const permission_group_site = /** @type {((inputs?: Permission_Group_SiteInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Permission_Group_SiteInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Situs")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("站点")
	return /** @type {LocalizedString} */ ("Site")
});