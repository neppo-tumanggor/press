/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Users_Role_DesignerInputs */



/**
* | output |
* | --- |
* | "Designer" |
*
* @param {Users_Role_DesignerInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const users_role_designer = /** @type {((inputs?: Users_Role_DesignerInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Users_Role_DesignerInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Desainer")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("设计师")
	return /** @type {LocalizedString} */ ("Designer")
});