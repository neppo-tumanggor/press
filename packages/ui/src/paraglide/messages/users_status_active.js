/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Users_Status_ActiveInputs */



/**
* | output |
* | --- |
* | "Active" |
*
* @param {Users_Status_ActiveInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const users_status_active = /** @type {((inputs?: Users_Status_ActiveInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Users_Status_ActiveInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Aktif")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("正常")
	return /** @type {LocalizedString} */ ("Active")
});