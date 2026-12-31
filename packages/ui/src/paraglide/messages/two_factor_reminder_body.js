/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Two_Factor_Reminder_BodyInputs */



/**
* | output |
* | --- |
* | "Turn on two-step verification to add another layer of security." |
*
* @param {Two_Factor_Reminder_BodyInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const two_factor_reminder_body = /** @type {((inputs?: Two_Factor_Reminder_BodyInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Two_Factor_Reminder_BodyInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Nyalakan verifikasi dua langkah untuk menambah lapisan keamanan.")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("开启两步验证，增加一层安全保护。")
	return /** @type {LocalizedString} */ ("Turn on two-step verification to add another layer of security.")
});