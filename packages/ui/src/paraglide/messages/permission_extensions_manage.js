/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Permission_Extensions_ManageInputs */



/**
* | output |
* | --- |
* | "Manage plugins, themes, and domains" |
*
* @param {Permission_Extensions_ManageInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const permission_extensions_manage = /** @type {((inputs?: Permission_Extensions_ManageInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Permission_Extensions_ManageInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Kelola plugin, tema, dan domain")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("管理插件、主题和域名")
	return /** @type {LocalizedString} */ ("Manage plugins, themes, and domains")
});