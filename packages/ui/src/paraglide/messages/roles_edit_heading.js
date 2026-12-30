/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Roles_Edit_HeadingInputs */



/**
* | output |
* | --- |
* | "Edit role" |
*
* @param {Roles_Edit_HeadingInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const roles_edit_heading = /** @type {((inputs?: Roles_Edit_HeadingInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Roles_Edit_HeadingInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Ubah peran")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("编辑角色")
	return /** @type {LocalizedString} */ ("Edit role")
});