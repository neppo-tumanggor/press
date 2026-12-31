/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Two_Factor_Reminder_LinkInputs */



/**
* | output |
* | --- |
* | "Set up two-step verification" |
*
* @param {Two_Factor_Reminder_LinkInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const two_factor_reminder_link = /** @type {((inputs?: Two_Factor_Reminder_LinkInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Two_Factor_Reminder_LinkInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Siapkan verifikasi dua langkah")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("设置两步验证")
	return /** @type {LocalizedString} */ ("Set up two-step verification")
});