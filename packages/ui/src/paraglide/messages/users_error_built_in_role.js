/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Users_Error_Built_In_RoleInputs */



/**
* | output |
* | --- |
* | "Built-in roles cannot be changed or deleted." |
*
* @param {Users_Error_Built_In_RoleInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const users_error_built_in_role = /** @type {((inputs?: Users_Error_Built_In_RoleInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Users_Error_Built_In_RoleInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Peran bawaan tidak dapat diubah atau dihapus.")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("内置角色无法更改或删除。")
	return /** @type {LocalizedString} */ ("Built-in roles cannot be changed or deleted.")
});