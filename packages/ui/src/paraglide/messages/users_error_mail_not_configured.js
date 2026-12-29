/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Users_Error_Mail_Not_ConfiguredInputs */



/**
* | output |
* | --- |
* | "Configure email settings before inviting users." |
*
* @param {Users_Error_Mail_Not_ConfiguredInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const users_error_mail_not_configured = /** @type {((inputs?: Users_Error_Mail_Not_ConfiguredInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Users_Error_Mail_Not_ConfiguredInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Atur server email terlebih dahulu sebelum mengundang pengguna.")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("邀请用户前请先配置邮件设置。")
	return /** @type {LocalizedString} */ ("Configure email settings before inviting users.")
});