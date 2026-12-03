/**
 * Read-Only MongoDB Data Reader for sales.brd2@swatiswitchgears.com
 *
 * Strictly READ-ONLY: performs zero inserts, updates, deletes, or schema changes.
 * Reads from: leads, accounts, deals, customers, quotations.
 *
 * Usage:
 *   node server/scripts/readSalesBrd2Data.js
 *   node server/scripts/readSalesBrd2Data.js --dry-run
 *   node server/scripts/readSalesBrd2Data.js --summary
 *   node server/scripts/readSalesBrd2Data.js --collection=deals
 *   node server/scripts/readSalesBrd2Data.js > sales_brd2_data.json
 */

const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.join(__dirname, '../.env') });
const { connectDatabase, disconnectDatabase, mongoose } = require('../config/db');

const TARGET_EMAIL = 'sales.brd2@swatiswitchgears.com';
const TARGET_COLLECTIONS = ['leads', 'accounts', 'deals', 'customers', 'quotations'];

const args = process.argv.slice(2);
const isDryRun = args.includes('--dry-run');
const isSummary = args.includes('--summary');
const collectionArg = args.find((a) => a.startsWith('--collection='));
const requestedCollection = collectionArg ? collectionArg.split('=')[1]?.trim() : null;

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildUniqueList(values) {
  const seen = new Set();
  const result = [];
  for (const val of values) {
    if (val === undefined || val === null || val === '') continue;
    const key = typeof val === 'object' ? String(val) : `${typeof val}:${val}`;
    if (!seen.has(key)) {
      seen.add(key);
      result.push(val);
    }
  }
  return result;
}

function buildOwnershipQuery(userDocs) {
  const rawIds = [];
  const ownerCodes = [];
  const names = [];
  const emails = [TARGET_EMAIL];

  for (const u of userDocs) {
    if (u._id) rawIds.push(u._id, String(u._id));
    if (u.id) rawIds.push(u.id, String(u.id));
    if (u.legacyId) rawIds.push(u.legacyId, String(u.legacyId));

    if (u.ownerCode !== undefined && u.ownerCode !== null && u.ownerCode !== '') {
      ownerCodes.push(String(u.ownerCode));
      const num = Number(u.ownerCode);
      if (!Number.isNaN(num)) ownerCodes.push(num);
    }
    if (u.employeeId !== undefined && u.employeeId !== null && u.employeeId !== '') {
      ownerCodes.push(String(u.employeeId));
    }

    if (u.name) names.push(String(u.name).trim());
    if (u.username) names.push(String(u.username).trim());
    if (u.email) emails.push(String(u.email).trim());
  }

  const allUserIds = buildUniqueList(rawIds);
  const allOwnerCodes = buildUniqueList(ownerCodes);
  const allNames = buildUniqueList(names);
  const allEmails = buildUniqueList(emails);

  const orClauses = [];

  if (allUserIds.length > 0) {
    orClauses.push(
      { ownerUserId: { $in: allUserIds } },
      { assignedTo: { $in: allUserIds } },
      { createdBy: { $in: allUserIds } },
      { userId: { $in: allUserIds } },
      { 'data.ownerUserId': { $in: allUserIds } },
      { 'data.assignedTo': { $in: allUserIds } },
      { 'data.createdBy': { $in: allUserIds } },
      { 'data.userId': { $in: allUserIds } },
    );
  }

  if (allOwnerCodes.length > 0) {
    orClauses.push(
      { ownerCode: { $in: allOwnerCodes } },
      { accountOwnerCode: { $in: allOwnerCodes } },
      { customerOwnerCode: { $in: allOwnerCodes } },
      { 'data.ownerCode': { $in: allOwnerCodes } },
      { 'data.customerOwnerCode': { $in: allOwnerCodes } },
    );
  }

  for (const email of allEmails) {
    const emailRegex = new RegExp(`^${escapeRegex(email)}$`, 'i');
    orClauses.push(
      { ownerEmail: emailRegex },
      { createdByEmail: emailRegex },
      { assignedToEmail: emailRegex },
      { 'data.ownerEmail': emailRegex },
    );
  }

  for (const name of allNames) {
    const nameRegex = new RegExp(`^${escapeRegex(name)}$`, 'i');
    orClauses.push(
      { ownerName: nameRegex },
      { dealOwner: nameRegex },
      { accountOwner: nameRegex },
      { quotationOwner: nameRegex },
      { addedByName: nameRegex },
      { assignedUserName: nameRegex },
      { sales_person: nameRegex },
      { salesPerson: nameRegex },
      { owner: nameRegex },
      { selectedAccountOwner: nameRegex },
      { 'data.ownerName': nameRegex },
      { 'data.dealOwner': nameRegex },
      { 'data.accountOwner': nameRegex },
      { 'data.quotationOwner': nameRegex },
      { 'data.selectedAccountOwner': nameRegex },
      { 'data.customerOwner': nameRegex },
      { 'data.customerOwnerName': nameRegex },
      { 'data.assignedUserName': nameRegex },
      { 'formData.accountOwner': nameRegex },
    );
  }

  return {
    query: orClauses.length > 0 ? { $or: orClauses } : { _id: null },
    meta: { allUserIds: allUserIds.map(String), allOwnerCodes, allNames, allEmails },
  };
}

function summarizeDoc(doc) {
  return {
    _id: doc._id,
    legacyId: doc.legacyId ?? null,
    name:
      doc.name ||
      doc.dealName ||
      doc.accountName ||
      doc.customerName ||
      doc.companyName ||
      doc.quoteNumber ||
      doc.quotationNumber ||
      doc.title ||
      null,
    ownerCode: doc.ownerCode || doc.accountOwnerCode || doc.customerOwnerCode || doc.data?.ownerCode || null,
    ownerUserId: doc.ownerUserId || doc.assignedTo || doc.userId || doc.data?.ownerUserId || null,
    ownerName: doc.ownerName || doc.dealOwner || doc.accountOwner || doc.quotationOwner || null,
    createdAt: doc.createdAt || null,
  };
}

async function main() {
  if (requestedCollection && !TARGET_COLLECTIONS.includes(requestedCollection)) {
    console.error(
      `Invalid --collection="${requestedCollection}". Allowed: ${TARGET_COLLECTIONS.join(', ')}`,
    );
    process.exit(1);
  }

  const collectionsToRead = requestedCollection ? [requestedCollection] : TARGET_COLLECTIONS;

  try {
    await connectDatabase();
    const db = mongoose.connection.db;

    const userDocs = await db
      .collection('users')
      .find({ email: new RegExp(`^${escapeRegex(TARGET_EMAIL)}$`, 'i') })
      .toArray();

    if (userDocs.length === 0) {
      console.error(`No user found in "users" collection for email: ${TARGET_EMAIL}`);
      await disconnectDatabase();
      process.exit(1);
    }

    const { query, meta } = buildOwnershipQuery(userDocs);

    const output = {
      mode: isDryRun ? 'dry-run' : isSummary ? 'summary' : 'full',
      targetEmail: TARGET_EMAIL,
      resolvedUsers: userDocs.map((u) => ({
        _id: u._id,
        id: u.id ?? null,
        legacyId: u.legacyId ?? null,
        name: u.name ?? null,
        username: u.username ?? null,
        email: u.email ?? null,
        ownerCode: u.ownerCode ?? null,
        role: u.role ?? null,
        companyId: u.companyId ?? null,
      })),
      matchedIdentifiers: meta,
      collections: {},
    };

    for (const colName of collectionsToRead) {
      const col = db.collection(colName);
      if (isDryRun) {
        const count = await col.countDocuments(query);
        output.collections[colName] = { count };
      } else {
        const docs = await col.find(query).toArray();
        output.collections[colName] = {
          count: docs.length,
          documents: isSummary ? docs.map(summarizeDoc) : docs,
        };
      }
    }

    console.log(JSON.stringify(output, null, 2));
    await disconnectDatabase();
    process.exit(0);
  } catch (err) {
    console.error('Error reading MongoDB data:', err);
    try {
      await disconnectDatabase();
    } catch (_) {
      // Ignore disconnect errors during failure cleanup
    }
    process.exit(1);
  }
}

main();
