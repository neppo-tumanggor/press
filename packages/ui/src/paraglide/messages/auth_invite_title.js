/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Auth_Invite_TitleInputs */



/**
* | output |
* | --- |
* | "Accept invitation" |
*
* @param {Auth_Invite_TitleInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const auth_invite_title = /** @type {((inputs?: Auth_Invite_TitleInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Auth_Invite_TitleInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Terima undangan")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("接受邀请")
	return /** @type {LocalizedString} */ ("Accept invitation")
});