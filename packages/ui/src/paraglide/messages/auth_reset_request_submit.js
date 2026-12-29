/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Auth_Reset_Request_SubmitInputs */



/**
* | output |
* | --- |
* | "Send reset link" |
*
* @param {Auth_Reset_Request_SubmitInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const auth_reset_request_submit = /** @type {((inputs?: Auth_Reset_Request_SubmitInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Auth_Reset_Request_SubmitInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Kirim tautan pemulihan")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("发送重置链接")
	return /** @type {LocalizedString} */ ("Send reset link")
});