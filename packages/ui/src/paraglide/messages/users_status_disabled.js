/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Users_Status_DisabledInputs */



/**
* | output |
* | --- |
* | "Disabled" |
*
* @param {Users_Status_DisabledInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const users_status_disabled = /** @type {((inputs?: Users_Status_DisabledInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Users_Status_DisabledInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Nonaktif")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("已停用")
	return /** @type {LocalizedString} */ ("Disabled")
});