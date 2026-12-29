/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Users_DisableInputs */



/**
* | output |
* | --- |
* | "Disable" |
*
* @param {Users_DisableInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const users_disable = /** @type {((inputs?: Users_DisableInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Users_DisableInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Nonaktifkan")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("停用")
	return /** @type {LocalizedString} */ ("Disable")
});