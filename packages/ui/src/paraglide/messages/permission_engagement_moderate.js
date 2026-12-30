/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Permission_Engagement_ModerateInputs */



/**
* | output |
* | --- |
* | "Moderate forms and comments" |
*
* @param {Permission_Engagement_ModerateInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const permission_engagement_moderate = /** @type {((inputs?: Permission_Engagement_ModerateInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Permission_Engagement_ModerateInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Moderasi formulir dan komentar")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("审核表单和评论")
	return /** @type {LocalizedString} */ ("Moderate forms and comments")
});