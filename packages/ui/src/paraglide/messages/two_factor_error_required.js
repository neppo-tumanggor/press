/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Two_Factor_Error_RequiredInputs */



/**
* | output |
* | --- |
* | "This site requires two-step verification." |
*
* @param {Two_Factor_Error_RequiredInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const two_factor_error_required = /** @type {((inputs?: Two_Factor_Error_RequiredInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Two_Factor_Error_RequiredInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Situs ini mewajibkan verifikasi dua langkah.")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("本站点要求使用两步验证。")
	return /** @type {LocalizedString} */ ("This site requires two-step verification.")
});