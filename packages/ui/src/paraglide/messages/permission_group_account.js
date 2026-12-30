/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Permission_Group_AccountInputs */



/**
* | output |
* | --- |
* | "Account" |
*
* @param {Permission_Group_AccountInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const permission_group_account = /** @type {((inputs?: Permission_Group_AccountInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Permission_Group_AccountInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Akun")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("账户")
	return /** @type {LocalizedString} */ ("Account")
});