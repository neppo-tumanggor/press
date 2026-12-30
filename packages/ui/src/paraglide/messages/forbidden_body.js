/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Forbidden_BodyInputs */



/**
* | output |
* | --- |
* | "Your role does not have permission to open this page." |
*
* @param {Forbidden_BodyInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const forbidden_body = /** @type {((inputs?: Forbidden_BodyInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Forbidden_BodyInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Peran Anda tidak memiliki izin untuk membuka halaman ini.")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("您的角色无权打开此页面。")
	return /** @type {LocalizedString} */ ("Your role does not have permission to open this page.")
});