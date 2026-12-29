/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Nav_Email_SettingsInputs */



/**
* | output |
* | --- |
* | "Email settings" |
*
* @param {Nav_Email_SettingsInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const nav_email_settings = /** @type {((inputs?: Nav_Email_SettingsInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Nav_Email_SettingsInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Pengaturan email")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("邮件设置")
	return /** @type {LocalizedString} */ ("Email settings")
});