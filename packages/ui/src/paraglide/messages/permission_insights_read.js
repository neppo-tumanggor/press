/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Permission_Insights_ReadInputs */



/**
* | output |
* | --- |
* | "View visit statistics" |
*
* @param {Permission_Insights_ReadInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const permission_insights_read = /** @type {((inputs?: Permission_Insights_ReadInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Permission_Insights_ReadInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Lihat statistik kunjungan")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("查看访问统计")
	return /** @type {LocalizedString} */ ("View visit statistics")
});