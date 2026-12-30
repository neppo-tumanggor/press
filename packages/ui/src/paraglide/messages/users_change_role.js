/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Users_Change_RoleInputs */



/**
* | output |
* | --- |
* | "Change role" |
*
* @param {Users_Change_RoleInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const users_change_role = /** @type {((inputs?: Users_Change_RoleInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Users_Change_RoleInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Ubah peran")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("更改角色")
	return /** @type {LocalizedString} */ ("Change role")
});