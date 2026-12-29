/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Email_SavedInputs */



/**
* | output |
* | --- |
* | "Email settings saved." |
*
* @param {Email_SavedInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const email_saved = /** @type {((inputs?: Email_SavedInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Email_SavedInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Pengaturan email tersimpan.")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("邮件设置已保存。")
	return /** @type {LocalizedString} */ ("Email settings saved.")
});