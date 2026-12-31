/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Security_SavedInputs */



/**
* | output |
* | --- |
* | "Security settings saved." |
*
* @param {Security_SavedInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const security_saved = /** @type {((inputs?: Security_SavedInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Security_SavedInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Pengaturan keamanan tersimpan.")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("安全设置已保存。")
	return /** @type {LocalizedString} */ ("Security settings saved.")
});