/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Security_Require_Two_Factor_HintInputs */



/**
* | output |
* | --- |
* | "Users must turn it on before using the dashboard." |
*
* @param {Security_Require_Two_Factor_HintInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const security_require_two_factor_hint = /** @type {((inputs?: Security_Require_Two_Factor_HintInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Security_Require_Two_Factor_HintInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Pengguna harus menyalakannya sebelum memakai dashboard.")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("用户必须先开启才能使用仪表盘。")
	return /** @type {LocalizedString} */ ("Users must turn it on before using the dashboard.")
});