/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Roles_DeletedInputs */



/**
* | output |
* | --- |
* | "Role deleted." |
*
* @param {Roles_DeletedInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const roles_deleted = /** @type {((inputs?: Roles_DeletedInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Roles_DeletedInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Peran dihapus.")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("角色已删除。")
	return /** @type {LocalizedString} */ ("Role deleted.")
});