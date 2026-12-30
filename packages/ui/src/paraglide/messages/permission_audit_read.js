/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Permission_Audit_ReadInputs */



/**
* | output |
* | --- |
* | "View audit log" |
*
* @param {Permission_Audit_ReadInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const permission_audit_read = /** @type {((inputs?: Permission_Audit_ReadInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Permission_Audit_ReadInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Lihat catatan tindakan")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("查看操作日志")
	return /** @type {LocalizedString} */ ("View audit log")
});