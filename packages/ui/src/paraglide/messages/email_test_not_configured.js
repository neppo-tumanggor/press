/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Email_Test_Not_ConfiguredInputs */



/**
* | output |
* | --- |
* | "Save your email settings before sending a test email." |
*
* @param {Email_Test_Not_ConfiguredInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const email_test_not_configured = /** @type {((inputs?: Email_Test_Not_ConfiguredInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Email_Test_Not_ConfiguredInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Simpan pengaturan email terlebih dahulu sebelum mengirim email uji.")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("发送测试邮件前请先保存邮件设置。")
	return /** @type {LocalizedString} */ ("Save your email settings before sending a test email.")
});