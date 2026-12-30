/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Users_Error_Role_In_UseInputs */



/**
* | output |
* | --- |
* | "This role is still in use." |
*
* @param {Users_Error_Role_In_UseInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const users_error_role_in_use = /** @type {((inputs?: Users_Error_Role_In_UseInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Users_Error_Role_In_UseInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Peran ini masih dipakai.")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("该角色仍在使用中。")
	return /** @type {LocalizedString} */ ("This role is still in use.")
});