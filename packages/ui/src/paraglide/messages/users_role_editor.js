/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Users_Role_EditorInputs */



/**
* | output |
* | --- |
* | "Editor" |
*
* @param {Users_Role_EditorInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const users_role_editor = /** @type {((inputs?: Users_Role_EditorInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Users_Role_EditorInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Editor")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("编辑")
	return /** @type {LocalizedString} */ ("Editor")
});