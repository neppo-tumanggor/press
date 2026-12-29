/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Auth_Error_TokenInputs */



/**
* | output |
* | --- |
* | "This link is not valid or has expired." |
*
* @param {Auth_Error_TokenInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const auth_error_token = /** @type {((inputs?: Auth_Error_TokenInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Auth_Error_TokenInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Tautan ini tidak sah atau sudah kedaluwarsa.")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("此链接无效或已过期。")
	return /** @type {LocalizedString} */ ("This link is not valid or has expired.")
});