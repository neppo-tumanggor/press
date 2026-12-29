/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Auth_Error_GenericInputs */



/**
* | output |
* | --- |
* | "Something went wrong. Please try again." |
*
* @param {Auth_Error_GenericInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const auth_error_generic = /** @type {((inputs?: Auth_Error_GenericInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Auth_Error_GenericInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Terjadi kesalahan. Silakan coba lagi.")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("出现错误，请重试。")
	return /** @type {LocalizedString} */ ("Something went wrong. Please try again.")
});