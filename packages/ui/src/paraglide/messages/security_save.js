/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Security_SaveInputs */



/**
* | output |
* | --- |
* | "Save security settings" |
*
* @param {Security_SaveInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const security_save = /** @type {((inputs?: Security_SaveInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Security_SaveInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Simpan pengaturan keamanan")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("保存安全设置")
	return /** @type {LocalizedString} */ ("Save security settings")
});