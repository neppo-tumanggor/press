/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Panel_OverviewInputs */



/**
* | output |
* | --- |
* | "Overview" |
*
* @param {Panel_OverviewInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const panel_overview = /** @type {((inputs?: Panel_OverviewInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Panel_OverviewInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Ringkasan")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("概览")
	return /** @type {LocalizedString} */ ("Overview")
});