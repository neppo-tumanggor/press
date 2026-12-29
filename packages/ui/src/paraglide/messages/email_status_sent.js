/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Email_Status_SentInputs */



/**
* | output |
* | --- |
* | "Last email sent." |
*
* @param {Email_Status_SentInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const email_status_sent = /** @type {((inputs?: Email_Status_SentInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Email_Status_SentInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Email terakhir berhasil dikirim.")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("最近一封邮件已发送。")
	return /** @type {LocalizedString} */ ("Last email sent.")
});