/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Two_Factor_Reminder_TitleInputs */



/**
* | output |
* | --- |
* | "Protect your admin account" |
*
* @param {Two_Factor_Reminder_TitleInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const two_factor_reminder_title = /** @type {((inputs?: Two_Factor_Reminder_TitleInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Two_Factor_Reminder_TitleInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Amankan akun admin Anda")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("保护您的管理员账号")
	return /** @type {LocalizedString} */ ("Protect your admin account")
});