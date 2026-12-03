/**
 * Frontend submission configuration.
 *
 * Submissions are sent to the server-side /api/join endpoint, which validates,
 * rate-limits, and writes records to Airtable (PEOPLE + ACTIVITIES) without
 * exposing database credentials in the browser.
 */
export const FORM_ENDPOINT = '/api/join';

export const CONTACT_EMAIL = 'hello@example.com';
