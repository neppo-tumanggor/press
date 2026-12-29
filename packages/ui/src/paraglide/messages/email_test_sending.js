/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Email_Test_SendingInputs */



/**
* | output |
* | --- |
* | "Sending" |
*
* @param {Email_Test_SendingInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const email_test_sending = /** @type {((inputs?: Email_Test_SendingInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Email_Test_SendingInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Mengirim")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("正在发送")
	return /** @type {LocalizedString} */ ("Sending")
});