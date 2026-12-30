/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Roles_PermissionsInputs */



/**
* | output |
* | --- |
* | "Permissions" |
*
* @param {Roles_PermissionsInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const roles_permissions = /** @type {((inputs?: Roles_PermissionsInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Roles_PermissionsInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Hak akses")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("权限")
	return /** @type {LocalizedString} */ ("Permissions")
});