/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Panel_Error_BodyInputs */



/**
* | output |
* | --- |
* | "The rest of the dashboard still works. You can reload this page." |
*
* @param {Panel_Error_BodyInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const panel_error_body = /** @type {((inputs?: Panel_Error_BodyInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Panel_Error_BodyInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Bagian lain dasbor tetap dapat dipakai. Anda dapat memuat ulang halaman ini.")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("仪表盘的其他部分仍可使用。您可以重新加载此页面。")
	return /** @type {LocalizedString} */ ("The rest of the dashboard still works. You can reload this page.")
});