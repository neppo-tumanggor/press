/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Close_MenuInputs */



/**
* | output |
* | --- |
* | "Close menu" |
*
* @param {Close_MenuInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const close_menu = /** @type {((inputs?: Close_MenuInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Close_MenuInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Tutup menu")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("关闭菜单")
	return /** @type {LocalizedString} */ ("Close menu")
});