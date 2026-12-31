/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Two_Factor_Recovery_WarningInputs */



/**
* | output |
* | --- |
* | "Save these codes now. They will not be shown again." |
*
* @param {Two_Factor_Recovery_WarningInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const two_factor_recovery_warning = /** @type {((inputs?: Two_Factor_Recovery_WarningInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Two_Factor_Recovery_WarningInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Simpan kode ini sekarang. Kode tidak akan ditampilkan lagi.")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("请立即保存这些恢复码，它们不会再次显示。")
	return /** @type {LocalizedString} */ ("Save these codes now. They will not be shown again.")
});