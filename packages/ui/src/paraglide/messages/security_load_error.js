/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Security_Load_ErrorInputs */



/**
* | output |
* | --- |
* | "Could not load security settings." |
*
* @param {Security_Load_ErrorInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const security_load_error = /** @type {((inputs?: Security_Load_ErrorInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Security_Load_ErrorInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Pengaturan keamanan belum dapat dimuat.")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("无法加载安全设置。")
	return /** @type {LocalizedString} */ ("Could not load security settings.")
});