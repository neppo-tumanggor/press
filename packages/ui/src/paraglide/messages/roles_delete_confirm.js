/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Roles_Delete_ConfirmInputs */



/**
* | output |
* | --- |
* | "Delete this role? This cannot be undone." |
*
* @param {Roles_Delete_ConfirmInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const roles_delete_confirm = /** @type {((inputs?: Roles_Delete_ConfirmInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Roles_Delete_ConfirmInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Hapus peran ini? Tindakan ini tidak dapat dibatalkan.")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("删除此角色？此操作无法撤销。")
	return /** @type {LocalizedString} */ ("Delete this role? This cannot be undone.")
});