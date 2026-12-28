/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Panel_ActivityInputs */



/**
* | output |
* | --- |
* | "Activity" |
*
* @param {Panel_ActivityInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const panel_activity = /** @type {((inputs?: Panel_ActivityInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Panel_ActivityInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Aktivitas")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("动态")
	return /** @type {LocalizedString} */ ("Activity")
});