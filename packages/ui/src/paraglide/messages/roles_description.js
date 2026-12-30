/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Roles_DescriptionInputs */



/**
* | output |
* | --- |
* | "Description" |
*
* @param {Roles_DescriptionInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const roles_description = /** @type {((inputs?: Roles_DescriptionInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Roles_DescriptionInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Keterangan")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("说明")
	return /** @type {LocalizedString} */ ("Description")
});