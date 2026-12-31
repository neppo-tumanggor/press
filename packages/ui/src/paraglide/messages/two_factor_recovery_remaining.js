/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{ count: NonNullable<unknown> }} Two_Factor_Recovery_RemainingInputs */



/**
* | output |
* | --- |
* | "{count} recovery codes left." |
*
* @param {Two_Factor_Recovery_RemainingInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const two_factor_recovery_remaining = /** @type {((inputs: Two_Factor_Recovery_RemainingInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Two_Factor_Recovery_RemainingInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((i, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ (`Sisa ${i?.count} kode pemulihan.`)
	if (locale === "zh-CN") return /** @type {LocalizedString} */ (`剩余 ${i?.count} 个恢复码。`)
	return /** @type {LocalizedString} */ (`${i?.count} recovery codes left.`)
});