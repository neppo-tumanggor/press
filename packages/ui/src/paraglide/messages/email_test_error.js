/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Email_Test_ErrorInputs */



/**
* | output |
* | --- |
* | "Could not queue test email." |
*
* @param {Email_Test_ErrorInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const email_test_error = /** @type {((inputs?: Email_Test_ErrorInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Email_Test_ErrorInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Email uji belum dapat diantrekan.")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("无法将测试邮件加入队列。")
	return /** @type {LocalizedString} */ ("Could not queue test email.")
});