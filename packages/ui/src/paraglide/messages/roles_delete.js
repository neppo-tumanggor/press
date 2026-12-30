/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Roles_DeleteInputs */



/**
* | output |
* | --- |
* | "Delete" |
*
* @param {Roles_DeleteInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const roles_delete = /** @type {((inputs?: Roles_DeleteInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Roles_DeleteInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Hapus")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("删除")
	return /** @type {LocalizedString} */ ("Delete")
});