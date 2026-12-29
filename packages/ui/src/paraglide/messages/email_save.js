/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Email_SaveInputs */



/**
* | output |
* | --- |
* | "Save settings" |
*
* @param {Email_SaveInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const email_save = /** @type {((inputs?: Email_SaveInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Email_SaveInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Simpan pengaturan")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("保存设置")
	return /** @type {LocalizedString} */ ("Save settings")
});