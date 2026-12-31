/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Two_Factor_Recovery_CopyInputs */



/**
* | output |
* | --- |
* | "Copy codes" |
*
* @param {Two_Factor_Recovery_CopyInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const two_factor_recovery_copy = /** @type {((inputs?: Two_Factor_Recovery_CopyInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Two_Factor_Recovery_CopyInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Salin kode")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("复制恢复码")
	return /** @type {LocalizedString} */ ("Copy codes")
});