/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Roles_SavedInputs */



/**
* | output |
* | --- |
* | "Role saved." |
*
* @param {Roles_SavedInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const roles_saved = /** @type {((inputs?: Roles_SavedInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Roles_SavedInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Peran tersimpan.")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("角色已保存。")
	return /** @type {LocalizedString} */ ("Role saved.")
});