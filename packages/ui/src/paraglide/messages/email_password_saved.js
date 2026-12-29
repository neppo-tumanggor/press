/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Email_Password_SavedInputs */



/**
* | output |
* | --- |
* | "A password is saved. Leave blank to keep it." |
*
* @param {Email_Password_SavedInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const email_password_saved = /** @type {((inputs?: Email_Password_SavedInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Email_Password_SavedInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Kata sandi sudah tersimpan. Biarkan kosong untuk mempertahankannya.")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("已保存密码。留空以保留现有密码。")
	return /** @type {LocalizedString} */ ("A password is saved. Leave blank to keep it.")
});