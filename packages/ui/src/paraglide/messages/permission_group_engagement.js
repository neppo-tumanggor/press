/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Permission_Group_EngagementInputs */



/**
* | output |
* | --- |
* | "Interaction" |
*
* @param {Permission_Group_EngagementInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const permission_group_engagement = /** @type {((inputs?: Permission_Group_EngagementInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Permission_Group_EngagementInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Interaksi")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("互动")
	return /** @type {LocalizedString} */ ("Interaction")
});