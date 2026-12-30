/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Roles_TitleInputs */



/**
* | output |
* | --- |
* | "Roles" |
*
* @param {Roles_TitleInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const roles_title = /** @type {((inputs?: Roles_TitleInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Roles_TitleInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Peran")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("角色")
	return /** @type {LocalizedString} */ ("Roles")
});