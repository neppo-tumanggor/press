/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Users_Invite_HeadingInputs */



/**
* | output |
* | --- |
* | "Invite user" |
*
* @param {Users_Invite_HeadingInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const users_invite_heading = /** @type {((inputs?: Users_Invite_HeadingInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Users_Invite_HeadingInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Undang pengguna")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("邀请用户")
	return /** @type {LocalizedString} */ ("Invite user")
});