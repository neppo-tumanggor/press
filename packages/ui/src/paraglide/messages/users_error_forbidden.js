/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Users_Error_ForbiddenInputs */



/**
* | output |
* | --- |
* | "You do not have permission for this action." |
*
* @param {Users_Error_ForbiddenInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const users_error_forbidden = /** @type {((inputs?: Users_Error_ForbiddenInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Users_Error_ForbiddenInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Anda tidak memiliki izin untuk tindakan ini.")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("您无权执行此操作。")
	return /** @type {LocalizedString} */ ("You do not have permission for this action.")
});