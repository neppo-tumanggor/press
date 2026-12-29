/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Auth_Reset_Confirm_SubmitInputs */



/**
* | output |
* | --- |
* | "Set new password" |
*
* @param {Auth_Reset_Confirm_SubmitInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const auth_reset_confirm_submit = /** @type {((inputs?: Auth_Reset_Confirm_SubmitInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Auth_Reset_Confirm_SubmitInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Simpan kata sandi baru")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("设置新密码")
	return /** @type {LocalizedString} */ ("Set new password")
});