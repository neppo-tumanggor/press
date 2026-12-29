/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Email_Status_NoneInputs */



/**
* | output |
* | --- |
* | "No emails have been sent yet." |
*
* @param {Email_Status_NoneInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const email_status_none = /** @type {((inputs?: Email_Status_NoneInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Email_Status_NoneInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Belum ada email yang dikirim.")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("尚未发送过邮件。")
	return /** @type {LocalizedString} */ ("No emails have been sent yet.")
});