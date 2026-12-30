/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Roles_Error_ActionInputs */



/**
* | output |
* | --- |
* | "Could not update role." |
*
* @param {Roles_Error_ActionInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const roles_error_action = /** @type {((inputs?: Roles_Error_ActionInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Roles_Error_ActionInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Peran belum dapat diperbarui.")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("无法更新角色。")
	return /** @type {LocalizedString} */ ("Could not update role.")
});