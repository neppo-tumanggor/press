/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Roles_Error_Not_FoundInputs */



/**
* | output |
* | --- |
* | "Role not found." |
*
* @param {Roles_Error_Not_FoundInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const roles_error_not_found = /** @type {((inputs?: Roles_Error_Not_FoundInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Roles_Error_Not_FoundInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Peran tidak ditemukan.")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("未找到角色。")
	return /** @type {LocalizedString} */ ("Role not found.")
});