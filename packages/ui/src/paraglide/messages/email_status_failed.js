/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Email_Status_FailedInputs */



/**
* | output |
* | --- |
* | "Last email failed." |
*
* @param {Email_Status_FailedInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const email_status_failed = /** @type {((inputs?: Email_Status_FailedInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Email_Status_FailedInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Pengiriman email terakhir gagal.")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("最近一封邮件发送失败。")
	return /** @type {LocalizedString} */ ("Last email failed.")
});