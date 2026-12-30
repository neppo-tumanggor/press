/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Roles_NameInputs */



/**
* | output |
* | --- |
* | "Role name" |
*
* @param {Roles_NameInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const roles_name = /** @type {((inputs?: Roles_NameInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Roles_NameInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Nama peran")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("角色名称")
	return /** @type {LocalizedString} */ ("Role name")
});