/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Email_Status_HeadingInputs */



/**
* | output |
* | --- |
* | "Last delivery" |
*
* @param {Email_Status_HeadingInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const email_status_heading = /** @type {((inputs?: Email_Status_HeadingInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Email_Status_HeadingInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Status kiriman terakhir")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("最近发送状态")
	return /** @type {LocalizedString} */ ("Last delivery")
});