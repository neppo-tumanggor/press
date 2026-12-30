/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Users_Error_Role_Name_TakenInputs */



/**
* | output |
* | --- |
* | "A role with this name already exists." |
*
* @param {Users_Error_Role_Name_TakenInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const users_error_role_name_taken = /** @type {((inputs?: Users_Error_Role_Name_TakenInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Users_Error_Role_Name_TakenInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Nama peran ini sudah dipakai.")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("已存在同名角色。")
	return /** @type {LocalizedString} */ ("A role with this name already exists.")
});