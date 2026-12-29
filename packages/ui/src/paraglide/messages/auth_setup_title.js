/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Auth_Setup_TitleInputs */



/**
* | output |
* | --- |
* | "Create admin account" |
*
* @param {Auth_Setup_TitleInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const auth_setup_title = /** @type {((inputs?: Auth_Setup_TitleInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Auth_Setup_TitleInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Buat akun admin")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("创建管理员账号")
	return /** @type {LocalizedString} */ ("Create admin account")
});