/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Users_InvitedInputs */



/**
* | output |
* | --- |
* | "Invitation queued." |
*
* @param {Users_InvitedInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const users_invited = /** @type {((inputs?: Users_InvitedInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Users_InvitedInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Undangan masuk antrean.")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("邀请已加入队列。")
	return /** @type {LocalizedString} */ ("Invitation queued.")
});