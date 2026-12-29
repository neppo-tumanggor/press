/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{ code: NonNullable<unknown> }} Email_Status_Error_CodeInputs */



/**
* | output |
* | --- |
* | "Error code: {code}" |
*
* @param {Email_Status_Error_CodeInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const email_status_error_code = /** @type {((inputs: Email_Status_Error_CodeInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Email_Status_Error_CodeInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((i, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ (`Kode galat: ${i?.code}`)
	if (locale === "zh-CN") return /** @type {LocalizedString} */ (`错误代码：${i?.code}`)
	return /** @type {LocalizedString} */ (`Error code: ${i?.code}`)
});