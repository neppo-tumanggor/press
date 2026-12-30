/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Roles_Built_InInputs */



/**
* | output |
* | --- |
* | "Built-in" |
*
* @param {Roles_Built_InInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const roles_built_in = /** @type {((inputs?: Roles_Built_InInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Roles_Built_InInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Bawaan")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("内置")
	return /** @type {LocalizedString} */ ("Built-in")
});