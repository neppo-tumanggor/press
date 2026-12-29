/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Users_Invite_SubmitInputs */



/**
* | output |
* | --- |
* | "Send invitation" |
*
* @param {Users_Invite_SubmitInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const users_invite_submit = /** @type {((inputs?: Users_Invite_SubmitInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Users_Invite_SubmitInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Kirim undangan")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("发送邀请")
	return /** @type {LocalizedString} */ ("Send invitation")
});