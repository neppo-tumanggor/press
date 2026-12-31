/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Two_Factor_Login_Use_RecoveryInputs */



/**
* | output |
* | --- |
* | "Use a recovery code" |
*
* @param {Two_Factor_Login_Use_RecoveryInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const two_factor_login_use_recovery = /** @type {((inputs?: Two_Factor_Login_Use_RecoveryInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Two_Factor_Login_Use_RecoveryInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Gunakan kode pemulihan")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("使用恢复码")
	return /** @type {LocalizedString} */ ("Use a recovery code")
});