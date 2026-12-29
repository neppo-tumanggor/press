/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Users_Error_Last_AdminInputs */



/**
* | output |
* | --- |
* | "At least one active admin must remain." |
*
* @param {Users_Error_Last_AdminInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const users_error_last_admin = /** @type {((inputs?: Users_Error_Last_AdminInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Users_Error_Last_AdminInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Minimal satu admin aktif harus tetap ada.")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("至少需要保留一名活跃管理员。")
	return /** @type {LocalizedString} */ ("At least one active admin must remain.")
});