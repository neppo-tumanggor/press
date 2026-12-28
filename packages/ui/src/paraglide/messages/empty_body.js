/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Empty_BodyInputs */



/**
* | output |
* | --- |
* | "When there is something to show, it will appear here." |
*
* @param {Empty_BodyInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const empty_body = /** @type {((inputs?: Empty_BodyInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Empty_BodyInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Jika sudah ada yang dapat ditampilkan, isinya akan muncul di sini.")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("有可显示的内容时，会显示在这里。")
	return /** @type {LocalizedString} */ ("When there is something to show, it will appear here.")
});