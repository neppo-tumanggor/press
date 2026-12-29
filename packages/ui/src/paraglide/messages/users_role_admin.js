/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Users_Role_AdminInputs */



/**
* | output |
* | --- |
* | "Admin" |
*
* @param {Users_Role_AdminInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const users_role_admin = /** @type {((inputs?: Users_Role_AdminInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Users_Role_AdminInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Admin")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("管理员")
	return /** @type {LocalizedString} */ ("Admin")
});