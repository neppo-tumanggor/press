/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Auth_Reset_RequestedInputs */



/**
* | output |
* | --- |
* | "If an active account matches that email, a reset link has been queued." |
*
* @param {Auth_Reset_RequestedInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const auth_reset_requested = /** @type {((inputs?: Auth_Reset_RequestedInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Auth_Reset_RequestedInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Jika ada akun aktif dengan email tersebut, tautan pemulihan telah diantrekan.")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("如果存在匹配的活跃账号，重置链接已加入发送队列。")
	return /** @type {LocalizedString} */ ("If an active account matches that email, a reset link has been queued.")
});