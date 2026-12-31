/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Nav_Security_SettingsInputs */



/**
* | output |
* | --- |
* | "Security" |
*
* @param {Nav_Security_SettingsInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const nav_security_settings = /** @type {((inputs?: Nav_Security_SettingsInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Nav_Security_SettingsInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Keamanan")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("安全")
	return /** @type {LocalizedString} */ ("Security")
});