/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Panel_Error_TitleInputs */



/**
* | output |
* | --- |
* | "This panel could not be shown." |
*
* @param {Panel_Error_TitleInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const panel_error_title = /** @type {((inputs?: Panel_Error_TitleInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Panel_Error_TitleInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Panel ini belum dapat ditampilkan.")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("此面板暂时无法显示。")
	return /** @type {LocalizedString} */ ("This panel could not be shown.")
});