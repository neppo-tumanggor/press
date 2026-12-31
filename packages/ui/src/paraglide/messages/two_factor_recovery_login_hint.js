/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Two_Factor_Recovery_Login_HintInputs */



/**
* | output |
* | --- |
* | "Enter one of your saved recovery codes." |
*
* @param {Two_Factor_Recovery_Login_HintInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const two_factor_recovery_login_hint = /** @type {((inputs?: Two_Factor_Recovery_Login_HintInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Two_Factor_Recovery_Login_HintInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Masukkan salah satu kode pemulihan yang Anda simpan.")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("输入您保存的一个恢复码。")
	return /** @type {LocalizedString} */ ("Enter one of your saved recovery codes.")
});