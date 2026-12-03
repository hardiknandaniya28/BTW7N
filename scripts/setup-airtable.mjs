import fs from 'node:fs';
import path from 'node:path';

/**
 * Automated Airtable Schema Provisioner for STUDIO HQ.
 *
 * Reads AIRTABLE_ACCESS_TOKEN, AIRTABLE_BASE_ID (app...), and optional
 * AIRTABLE_WORKSPACE_ID (wsp...) from process.env or .env.local.
 *
 * Usage:
 *   node scripts/setup-airtable.mjs
 */

function loadLocalEnv() {
  const envPath = path.resolve(process.cwd(), '.env.local');
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    const val = line.slice(eq + 1).trim();
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}

loadLocalEnv();

const TOKEN = (process.env.AIRTABLE_ACCESS_TOKEN || '').trim();
const BASE_ID = (process.env.AIRTABLE_BASE_ID || '').trim();
const WORKSPACE_ID = (process.env.AIRTABLE_WORKSPACE_ID || '').trim();
const META_ROOT = 'https://api.airtable.com/v0/meta';

if (!TOKEN) {
  console.error('Error: AIRTABLE_ACCESS_TOKEN is missing.');
  process.exit(1);
}

async function metaRequest(urlPath, method = 'GET', body) {
  const res = await fetch(`${META_ROOT}${urlPath}`, {
    method,
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : {};
  if (!res.ok) {
    throw new Error(
      `Airtable Metadata API ${method} ${urlPath} failed (${res.status}): ${JSON.stringify(data)}`,
    );
  }
  return data;
}

const ISO_DATE_OPTIONS = { dateFormat: { name: 'iso', format: 'YYYY-MM-DD' } };
const ISO_DATETIME_OPTIONS = {
  timeZone: 'utc',
  dateFormat: { name: 'iso', format: 'YYYY-MM-DD' },
  timeFormat: { name: '24hour', format: 'HH:mm' },
};

const TABLE_SCHEMAS = [
  {
    name: 'PEOPLE',
    description: 'Studio contributors, collaborators, and Join Us submissions.',
    fields: [
      { name: 'Full Name', type: 'singleLineText' },
      { name: 'Person ID', type: 'autoNumber' },
      { name: 'Email', type: 'email' },
      { name: 'Phone', type: 'phoneNumber' },
      { name: 'Location', type: 'singleLineText' },
      { name: 'Primary Discipline', type: 'singleLineText' },
      { name: 'Other Disciplines', type: 'multilineText' },
      { name: 'Skills', type: 'multilineText' },
      { name: 'Knowledge / Expertise', type: 'multilineText' },
      { name: 'Interests', type: 'multilineText' },
      { name: 'Personal Introduction', type: 'multilineText' },
      { name: 'Portfolio URL', type: 'url' },
      { name: 'Social Links', type: 'multilineText' },
      { name: 'Submission Date', type: 'date', options: ISO_DATE_OPTIONS },
      {
        name: 'Relationship Status',
        type: 'singleSelect',
        options: {
          choices: [
            { name: 'New Submission' },
            { name: 'Awaiting Review' },
            { name: 'Interesting' },
            { name: 'Contacted' },
            { name: 'Potential Collaborator' },
            { name: 'Active Relationship' },
            { name: 'Archived' },
          ],
        },
      },
      { name: 'Internal Notes', type: 'multilineText' },
      { name: 'Last Contacted', type: 'date', options: ISO_DATE_OPTIONS },
      { name: 'Follow-up Date', type: 'date', options: ISO_DATE_OPTIONS },
      {
        name: 'Welcome Email Status',
        type: 'singleSelect',
        options: {
          choices: [
            { name: 'Pending' },
            { name: 'Sent' },
            { name: 'Failed' },
          ],
        },
      },
      { name: 'Welcome Email Sent At', type: 'dateTime', options: ISO_DATETIME_OPTIONS },
      { name: 'Resend Email ID', type: 'singleLineText' },
      { name: 'Email Error', type: 'multilineText' },
      { name: 'Last Email Attempt', type: 'dateTime', options: ISO_DATETIME_OPTIONS },
    ],
  },
  {
    name: 'PROJECTS',
    description: 'Creative explorations, experiments, and studio initiatives.',
    fields: [
      { name: 'Project Name', type: 'singleLineText' },
      { name: 'Project ID', type: 'autoNumber' },
      { name: 'Description', type: 'multilineText' },
      { name: 'Concept', type: 'multilineText' },
      { name: 'Project Type', type: 'singleLineText' },
      {
        name: 'Project Status',
        type: 'singleSelect',
        options: {
          choices: [
            { name: 'Idea' },
            { name: 'Exploring' },
            { name: 'Planning' },
            { name: 'In Development' },
            { name: 'Active' },
            { name: 'On Hold' },
            { name: 'Completed' },
            { name: 'Archived' },
          ],
        },
      },
      { name: 'Start Date', type: 'date', options: ISO_DATE_OPTIONS },
      { name: 'Target Completion Date', type: 'date', options: ISO_DATE_OPTIONS },
      { name: 'Internal Notes', type: 'multilineText' },
      { name: 'Created Date', type: 'date', options: ISO_DATE_OPTIONS },
    ],
  },
  {
    name: 'TASKS',
    description: 'Action items across projects and studio operations.',
    fields: [
      { name: 'Task Name', type: 'singleLineText' },
      { name: 'Task ID', type: 'autoNumber' },
      { name: 'Description', type: 'multilineText' },
      {
        name: 'Priority',
        type: 'singleSelect',
        options: {
          choices: [
            { name: 'Low' },
            { name: 'Medium' },
            { name: 'High' },
            { name: 'Urgent' },
          ],
        },
      },
      {
        name: 'Status',
        type: 'singleSelect',
        options: {
          choices: [
            { name: 'To Do' },
            { name: 'In Progress' },
            { name: 'Under Review' },
            { name: 'Completed' },
            { name: 'Blocked' },
          ],
        },
      },
      { name: 'Due Date', type: 'date', options: ISO_DATE_OPTIONS },
      { name: 'Created Date', type: 'date', options: ISO_DATE_OPTIONS },
      { name: 'Completed Date', type: 'date', options: ISO_DATE_OPTIONS },
    ],
  },
  {
    name: 'NOTES',
    description: 'Conversations, meetings, research, and project notes.',
    fields: [
      { name: 'Note Title', type: 'singleLineText' },
      { name: 'Note ID', type: 'autoNumber' },
      { name: 'Note Content', type: 'multilineText' },
      {
        name: 'Note Type',
        type: 'singleSelect',
        options: {
          choices: [
            { name: 'Conversation' },
            { name: 'Meeting' },
            { name: 'Research' },
            { name: 'Idea' },
            { name: 'Collaboration' },
            { name: 'General' },
          ],
        },
      },
      { name: 'Created Date', type: 'date', options: ISO_DATE_OPTIONS },
      { name: 'Updated Date', type: 'date', options: ISO_DATE_OPTIONS },
    ],
  },
  {
    name: 'ACTIVITIES',
    description: 'Chronological log of submissions, outreach, and changes.',
    fields: [
      { name: 'Activity Description', type: 'singleLineText' },
      { name: 'Activity ID', type: 'autoNumber' },
      {
        name: 'Activity Type',
        type: 'singleSelect',
        options: {
          choices: [
            { name: 'Website Submission' },
            { name: 'Duplicate Email Submission' },
            { name: 'Status Change' },
            { name: 'Outreach' },
            { name: 'Project Update' },
            { name: 'Note Added' },
          ],
        },
      },
      { name: 'Date', type: 'date', options: ISO_DATE_OPTIONS },
      { name: 'Created By', type: 'singleLineText' },
    ],
  },
  {
    name: 'FOLLOW-UPS',
    description: 'Scheduled follow-ups with people and project collaborators.',
    fields: [
      { name: 'Follow-up Description', type: 'singleLineText' },
      { name: 'Follow-up ID', type: 'autoNumber' },
      { name: 'Due Date', type: 'date', options: ISO_DATE_OPTIONS },
      {
        name: 'Status',
        type: 'singleSelect',
        options: {
          choices: [
            { name: 'Upcoming' },
            { name: 'Completed' },
            { name: 'Cancelled' },
          ],
        },
      },
      { name: 'Assigned To', type: 'singleLineText' },
    ],
  },
];

// Bidirectional linked-record relationships
const LINK_DEFINITIONS = [
  {
    sourceTable: 'PROJECTS',
    fieldName: 'People Involved',
    targetTable: 'PEOPLE',
    inverseFieldName: 'Related Projects',
  },
  {
    sourceTable: 'TASKS',
    fieldName: 'Related Project',
    targetTable: 'PROJECTS',
    inverseFieldName: 'Related Tasks',
  },
  {
    sourceTable: 'TASKS',
    fieldName: 'Assigned Person',
    targetTable: 'PEOPLE',
    inverseFieldName: 'Assigned Tasks',
  },
  {
    sourceTable: 'NOTES',
    fieldName: 'Related Person',
    targetTable: 'PEOPLE',
    inverseFieldName: 'Notes',
  },
  {
    sourceTable: 'NOTES',
    fieldName: 'Related Project',
    targetTable: 'PROJECTS',
    inverseFieldName: 'Notes',
  },
  {
    sourceTable: 'ACTIVITIES',
    fieldName: 'Related Person',
    targetTable: 'PEOPLE',
    inverseFieldName: 'Activities',
  },
  {
    sourceTable: 'ACTIVITIES',
    fieldName: 'Related Project',
    targetTable: 'PROJECTS',
    inverseFieldName: 'Activities',
  },
  {
    sourceTable: 'FOLLOW-UPS',
    fieldName: 'Related Person',
    targetTable: 'PEOPLE',
    inverseFieldName: 'Follow-ups',
  },
  {
    sourceTable: 'FOLLOW-UPS',
    fieldName: 'Related Project',
    targetTable: 'PROJECTS',
    inverseFieldName: 'Follow-ups',
  },
];

async function ensureBaseId() {
  if (/^app[a-zA-Z0-9]{14,}$/.test(BASE_ID)) {
    return BASE_ID;
  }

  const { bases } = await metaRequest('/bases');
  const existing = (bases || []).find(
    (b) => b.name.toUpperCase() === 'STUDIO HQ' || b.name === BASE_ID,
  );
  if (existing) {
    console.log(`Found existing Airtable base "${existing.name}": ${existing.id}`);
    return existing.id;
  }

  if (!/^wsp[a-zA-Z0-9]{14,}$/.test(WORKSPACE_ID)) {
    console.error(
      [
        'Cannot create STUDIO HQ base automatically because neither a valid AIRTABLE_BASE_ID (app...)',
        'nor AIRTABLE_WORKSPACE_ID (wsp...) is set.',
        'Create a base named "STUDIO HQ" in Airtable, grant your token access to it,',
        'and put its Base ID (app...) in .env.local as AIRTABLE_BASE_ID.',
      ].join('\n'),
    );
    process.exit(1);
  }

  console.log(`Creating base "STUDIO HQ" in workspace ${WORKSPACE_ID}...`);
  const created = await metaRequest('/bases', 'POST', {
    name: 'STUDIO HQ',
    workspaceId: WORKSPACE_ID,
    tables: [TABLE_SCHEMAS[0]],
  });
  console.log(`Created base STUDIO HQ: ${created.id}`);
  console.log(`Update .env.local with: AIRTABLE_BASE_ID=${created.id}`);
  return created.id;
}

async function run() {
  const baseId = await ensureBaseId();
  const tablesRes = await metaRequest(`/bases/${baseId}/tables`);
  const tablesByName = new Map((tablesRes.tables || []).map((t) => [t.name, t]));

  // 1. Ensure all tables and non-link fields exist
  for (const schema of TABLE_SCHEMAS) {
    let table = tablesByName.get(schema.name);
    if (!table) {
      console.log(`Creating table ${schema.name}...`);
      table = await metaRequest(`/bases/${baseId}/tables`, 'POST', schema);
      tablesByName.set(schema.name, table);
      continue;
    }

    const existingFieldNames = new Set((table.fields || []).map((f) => f.name));
    for (const field of schema.fields) {
      if (!existingFieldNames.has(field.name)) {
        console.log(`Adding field "${field.name}" to ${schema.name}...`);
        const createdField = await metaRequest(
          `/bases/${baseId}/tables/${table.id}/fields`,
          'POST',
          field,
        );
        table.fields.push(createdField);
      }
    }
  }

  // 2. Refresh table metadata & ensure linked-record fields + inverse names exist
  const refreshed = await metaRequest(`/bases/${baseId}/tables`);
  const refreshedMap = new Map((refreshed.tables || []).map((t) => [t.name, t]));

  for (const link of LINK_DEFINITIONS) {
    const src = refreshedMap.get(link.sourceTable);
    const dst = refreshedMap.get(link.targetTable);
    if (!src || !dst) continue;

    const existingSrcField = (src.fields || []).find((f) => f.name === link.fieldName);
    if (existingSrcField) continue;

    console.log(
      `Linking ${link.sourceTable}.${link.fieldName} -> ${link.targetTable} (inverse: ${link.inverseFieldName})...`,
    );
    const createdLink = await metaRequest(
      `/bases/${baseId}/tables/${src.id}/fields`,
      'POST',
      {
        name: link.fieldName,
        type: 'multipleRecordLinks',
        options: {
          linkedTableId: dst.id,
        },
      },
    );

    const inverseFieldId = createdLink?.options?.inverseLinkFieldId;
    if (inverseFieldId && link.inverseFieldName) {
      try {
        await metaRequest(
          `/bases/${baseId}/tables/${dst.id}/fields/${inverseFieldId}`,
          'PATCH',
          { name: link.inverseFieldName },
        );
      } catch (err) {
        console.warn(
          `Note: could not rename inverse field on ${link.targetTable}: ${err.message}`,
        );
      }
    }
  }

  console.log(`\nSTUDIO HQ schema verification complete for base ${baseId}.`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
