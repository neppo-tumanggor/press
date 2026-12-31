/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Two_Factor_Error_ActionInputs */



/**
* | output |
* | --- |
* | "Could not update two-step verification." |
*
* @param {Two_Factor_Error_ActionInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const two_factor_error_action = /** @type {((inputs?: Two_Factor_Error_ActionInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Two_Factor_Error_ActionInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Verifikasi dua langkah belum dapat diperbarui.")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("无法更新两步验证。")
	return /** @type {LocalizedString} */ ("Could not update two-step verification.")
});