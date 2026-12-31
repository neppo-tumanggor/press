/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Two_Factor_Setup_ScanInputs */



/**
* | output |
* | --- |
* | "Add this key to your authenticator app, then enter the 6-digit code." |
*
* @param {Two_Factor_Setup_ScanInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const two_factor_setup_scan = /** @type {((inputs?: Two_Factor_Setup_ScanInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Two_Factor_Setup_ScanInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Tambahkan kunci ini ke aplikasi autentikator Anda, lalu masukkan kode 6 digit.")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("将此密钥添加到身份验证器应用，然后输入 6 位验证码。")
	return /** @type {LocalizedString} */ ("Add this key to your authenticator app, then enter the 6-digit code.")
});