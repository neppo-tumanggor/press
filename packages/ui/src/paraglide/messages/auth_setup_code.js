/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Auth_Setup_CodeInputs */



/**
* | output |
* | --- |
* | "Setup code" |
*
* @param {Auth_Setup_CodeInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const auth_setup_code = /** @type {((inputs?: Auth_Setup_CodeInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Auth_Setup_CodeInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Kode pemasangan")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("安装代码")
	return /** @type {LocalizedString} */ ("Setup code")
});