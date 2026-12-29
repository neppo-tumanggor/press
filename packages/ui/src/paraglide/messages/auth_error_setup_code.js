/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Auth_Error_Setup_CodeInputs */



/**
* | output |
* | --- |
* | "The setup code is not valid." |
*
* @param {Auth_Error_Setup_CodeInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const auth_error_setup_code = /** @type {((inputs?: Auth_Error_Setup_CodeInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Auth_Error_Setup_CodeInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Kode pemasangan tidak sah.")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("安装代码无效。")
	return /** @type {LocalizedString} */ ("The setup code is not valid.")
});