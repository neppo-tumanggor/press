/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Email_Test_HeadingInputs */



/**
* | output |
* | --- |
* | "Test email" |
*
* @param {Email_Test_HeadingInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const email_test_heading = /** @type {((inputs?: Email_Test_HeadingInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Email_Test_HeadingInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Email uji")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("测试邮件")
	return /** @type {LocalizedString} */ ("Test email")
});