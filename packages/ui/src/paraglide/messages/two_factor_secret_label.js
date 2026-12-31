/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Two_Factor_Secret_LabelInputs */



/**
* | output |
* | --- |
* | "Setup key" |
*
* @param {Two_Factor_Secret_LabelInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const two_factor_secret_label = /** @type {((inputs?: Two_Factor_Secret_LabelInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Two_Factor_Secret_LabelInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Kunci penyiapan")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("设置密钥")
	return /** @type {LocalizedString} */ ("Setup key")
});