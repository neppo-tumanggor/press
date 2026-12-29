/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Auth_Reset_DoneInputs */



/**
* | output |
* | --- |
* | "Your password has been updated. You can sign in now." |
*
* @param {Auth_Reset_DoneInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const auth_reset_done = /** @type {((inputs?: Auth_Reset_DoneInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Auth_Reset_DoneInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Kata sandi diperbarui. Anda sekarang dapat masuk.")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("密码已更新，现在可以登录。")
	return /** @type {LocalizedString} */ ("Your password has been updated. You can sign in now.")
});