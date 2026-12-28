/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Open_MenuInputs */



/**
* | output |
* | --- |
* | "Open menu" |
*
* @param {Open_MenuInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const open_menu = /** @type {((inputs?: Open_MenuInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Open_MenuInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Buka menu")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("打开菜单")
	return /** @type {LocalizedString} */ ("Open menu")
});