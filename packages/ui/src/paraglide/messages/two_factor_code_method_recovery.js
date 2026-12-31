/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Two_Factor_Code_Method_RecoveryInputs */



/**
* | output |
* | --- |
* | "Recovery code" |
*
* @param {Two_Factor_Code_Method_RecoveryInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const two_factor_code_method_recovery = /** @type {((inputs?: Two_Factor_Code_Method_RecoveryInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Two_Factor_Code_Method_RecoveryInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Kode pemulihan")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("恢复码")
	return /** @type {LocalizedString} */ ("Recovery code")
});