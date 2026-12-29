/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Email_Test_SendInputs */



/**
* | output |
* | --- |
* | "Send test email" |
*
* @param {Email_Test_SendInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const email_test_send = /** @type {((inputs?: Email_Test_SendInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Email_Test_SendInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Kirim email uji")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("发送测试邮件")
	return /** @type {LocalizedString} */ ("Send test email")
});