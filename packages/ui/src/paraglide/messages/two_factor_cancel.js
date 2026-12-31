/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Two_Factor_CancelInputs */



/**
* | output |
* | --- |
* | "Cancel" |
*
* @param {Two_Factor_CancelInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const two_factor_cancel = /** @type {((inputs?: Two_Factor_CancelInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Two_Factor_CancelInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Batal")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("取消")
	return /** @type {LocalizedString} */ ("Cancel")
});