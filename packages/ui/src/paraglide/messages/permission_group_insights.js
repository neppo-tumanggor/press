/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Permission_Group_InsightsInputs */



/**
* | output |
* | --- |
* | "Statistics" |
*
* @param {Permission_Group_InsightsInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const permission_group_insights = /** @type {((inputs?: Permission_Group_InsightsInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Permission_Group_InsightsInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Statistik")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("统计")
	return /** @type {LocalizedString} */ ("Statistics")
});