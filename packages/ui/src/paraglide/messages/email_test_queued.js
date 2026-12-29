/* eslint-disable */
import { getLocale, experimentalStaticLocale } from '../runtime.js';

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */

/** @typedef {{}} Email_Test_QueuedInputs */



/**
* | output |
* | --- |
* | "Test email queued." |
*
* @param {Email_Test_QueuedInputs} inputs
* @param {{ locale?: "en" | "id" | "zh-CN" }} options
* @returns {LocalizedString}
*/
export const email_test_queued = /** @type {((inputs?: Email_Test_QueuedInputs, options?: { locale?: "en" | "id" | "zh-CN" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Email_Test_QueuedInputs, { locale?: "en" | "id" | "zh-CN" }, {}>} */ ((inputs = {}, options = {}) => {
	void inputs;
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "id") return /** @type {LocalizedString} */ ("Email uji masuk antrean.")
	if (locale === "zh-CN") return /** @type {LocalizedString} */ ("测试邮件已加入队列。")
	return /** @type {LocalizedString} */ ("Test email queued.")
});