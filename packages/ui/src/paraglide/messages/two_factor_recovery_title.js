/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Two_Factor_Recovery_TitleInputs */



/**
* | output |
* | --- |
* | "Recovery codes" |
*
* @param {Two_Factor_Recovery_TitleInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const two_factor_recovery_title = /** @type {((inputs?: Two_Factor_Recovery_TitleInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Two_Factor_Recovery_TitleInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Kode pemulihan")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("恢复码")
	return /** @type {LocalizedString} */ ("Recovery codes")
});