/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Email_Test_ToInputs */



/**
* | output |
* | --- |
* | "Recipient address" |
*
* @param {Email_Test_ToInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const email_test_to = /** @type {((inputs?: Email_Test_ToInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Email_Test_ToInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Alamat penerima")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("收件人地址")
	return /** @type {LocalizedString} */ ("Recipient address")
});