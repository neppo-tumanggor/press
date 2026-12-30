/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Roles_List_HeadingInputs */



/**
* | output |
* | --- |
* | "Roles" |
*
* @param {Roles_List_HeadingInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const roles_list_heading = /** @type {((inputs?: Roles_List_HeadingInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Roles_List_HeadingInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Daftar peran")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("角色列表")
	return /** @type {LocalizedString} */ ("Roles")
});