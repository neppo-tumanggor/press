/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Security_Settings_TitleInputs */



/**
* | output |
* | --- |
* | "Security settings" |
*
* @param {Security_Settings_TitleInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const security_settings_title = /** @type {((inputs?: Security_Settings_TitleInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Security_Settings_TitleInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Pengaturan keamanan")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("安全设置")
	return /** @type {LocalizedString} */ ("Security settings")
});