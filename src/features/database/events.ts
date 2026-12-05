/**
 * Database events entry — the one append into `design_events`.
 *
 * Every writer that records an Event calls `appendDesignEvent` over its own
 * query handle, so the row's columns, the null defaults, and the diff's JSON
 * encoding live beside the table instead of being rebuilt by each writer.
 */
export { appendDesignEvent } from "./lib/events";
