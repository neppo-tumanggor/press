/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Two_Factor_RegenerateInputs */



/**
* | output |
* | --- |
* | "Create new recovery codes" |
*
* @param {Two_Factor_RegenerateInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const two_factor_regenerate = /** @type {((inputs?: Two_Factor_RegenerateInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Two_Factor_RegenerateInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Buat kode pemulihan baru")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("生成新的恢复码")
	return /** @type {LocalizedString} */ ("Create new recovery codes")
});