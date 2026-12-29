/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Auth_Setup_SubmitInputs */



/**
* | output |
* | --- |
* | "Create admin" |
*
* @param {Auth_Setup_SubmitInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const auth_setup_submit = /** @type {((inputs?: Auth_Setup_SubmitInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Auth_Setup_SubmitInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Buat admin")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("创建管理员")
	return /** @type {LocalizedString} */ ("Create admin")
});