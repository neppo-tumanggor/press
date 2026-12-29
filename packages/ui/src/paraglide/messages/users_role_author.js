/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Users_Role_AuthorInputs */



/**
* | output |
* | --- |
* | "Author" |
*
* @param {Users_Role_AuthorInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const users_role_author = /** @type {((inputs?: Users_Role_AuthorInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Users_Role_AuthorInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Penulis")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("作者")
	return /** @type {LocalizedString} */ ("Author")
});