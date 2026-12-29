/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Users_Error_ActionInputs */



/**
* | output |
* | --- |
* | "Could not update user." |
*
* @param {Users_Error_ActionInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const users_error_action = /** @type {((inputs?: Users_Error_ActionInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Users_Error_ActionInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Pengguna belum dapat diperbarui.")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("无法更新用户。")
	return /** @type {LocalizedString} */ ("Could not update user.")
});