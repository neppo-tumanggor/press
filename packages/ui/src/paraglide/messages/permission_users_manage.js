/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Permission_Users_ManageInputs */



/**
* | output |
* | --- |
* | "Manage users and roles" |
*
* @param {Permission_Users_ManageInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const permission_users_manage = /** @type {((inputs?: Permission_Users_ManageInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Permission_Users_ManageInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Kelola pengguna dan peran")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("管理用户和角色")
	return /** @type {LocalizedString} */ ("Manage users and roles")
});