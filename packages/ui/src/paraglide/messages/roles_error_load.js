/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Roles_Error_LoadInputs */



/**
* | output |
* | --- |
* | "Could not load roles." |
*
* @param {Roles_Error_LoadInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const roles_error_load = /** @type {((inputs?: Roles_Error_LoadInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Roles_Error_LoadInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Daftar peran belum dapat dimuat.")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("无法加载角色列表。")
	return /** @type {LocalizedString} */ ("Could not load roles.")
});