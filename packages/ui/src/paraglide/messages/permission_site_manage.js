/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Permission_Site_ManageInputs */



/**
* | output |
* | --- |
* | "Manage site, email, and backups" |
*
* @param {Permission_Site_ManageInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const permission_site_manage = /** @type {((inputs?: Permission_Site_ManageInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Permission_Site_ManageInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Kelola situs, email, dan cadangan")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("管理站点、邮件和备份")
	return /** @type {LocalizedString} */ ("Manage site, email, and backups")
});