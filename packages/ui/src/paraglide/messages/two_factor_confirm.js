/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Two_Factor_ConfirmInputs */



/**
* | output |
* | --- |
* | "Turn on" |
*
* @param {Two_Factor_ConfirmInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const two_factor_confirm = /** @type {((inputs?: Two_Factor_ConfirmInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Two_Factor_ConfirmInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Aktifkan")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("开启")
	return /** @type {LocalizedString} */ ("Turn on")
});