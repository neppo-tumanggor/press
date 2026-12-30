/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Permission_Group_DesignInputs */



/**
* | output |
* | --- |
* | "Design" |
*
* @param {Permission_Group_DesignInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const permission_group_design = /** @type {((inputs?: Permission_Group_DesignInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Permission_Group_DesignInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Desain")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("设计")
	return /** @type {LocalizedString} */ ("Design")
});