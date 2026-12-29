/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{ time: NonNullable<unknown> }} Email_Status_UpdatedInputs */



/**
* | output |
* | --- |
* | "Updated: {time}" |
*
* @param {Email_Status_UpdatedInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const email_status_updated = /** @type {((inputs: Email_Status_UpdatedInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Email_Status_UpdatedInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((i, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ (`Diperbarui: ${i?.time}`)
	if (locale === "zh-CN") return /** @type {LocalizedString} */ (`更新时间：${i?.time}`)
	return /** @type {LocalizedString} */ (`Updated: ${i?.time}`)
});