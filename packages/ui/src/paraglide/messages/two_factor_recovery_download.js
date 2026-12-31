/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Two_Factor_Recovery_DownloadInputs */



/**
* | output |
* | --- |
* | "Download codes" |
*
* @param {Two_Factor_Recovery_DownloadInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const two_factor_recovery_download = /** @type {((inputs?: Two_Factor_Recovery_DownloadInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Two_Factor_Recovery_DownloadInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Unduh kode")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("下载恢复码")
	return /** @type {LocalizedString} */ ("Download codes")
});