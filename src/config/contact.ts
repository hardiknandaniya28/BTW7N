/// <reference types="vite/client" />

/**
 * Frontend submission configuration.
 *
 * Submissions are sent to the server-side /api/join endpoint, which validates,
 * rate-limits, and writes records to Airtable (PEOPLE + ACTIVITIES) without
 * exposing database credentials in the browser.
 */
export const FORM_ENDPOINT = '/api/join';

const configuredEmail = (import.meta.env.VITE_CONTACT_EMAIL ?? '').trim();
export const CONTACT_EMAIL =
  configuredEmail && !/@example\.com$/i.test(configuredEmail)
    ? configuredEmail
    : '';
