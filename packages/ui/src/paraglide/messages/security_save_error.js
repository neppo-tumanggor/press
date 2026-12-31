/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Security_Save_ErrorInputs */



/**
* | output |
* | --- |
* | "Could not save security settings." |
*
* @param {Security_Save_ErrorInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const security_save_error = /** @type {((inputs?: Security_Save_ErrorInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Security_Save_ErrorInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Pengaturan keamanan belum dapat disimpan.")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("无法保存安全设置。")
	return /** @type {LocalizedString} */ ("Could not save security settings.")
});