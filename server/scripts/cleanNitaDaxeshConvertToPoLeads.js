/**
 * Standalone Cleanup Utility for `convert_to_po` Leads/Collections
 * Target Owners: Nita Bhavsar (mkt@swatiswitchgears.com) & Daxesh Rohit (sales.mumbai@swatiswitchgears.com)
 *
 * IMPORTANT SAFETY RULES:
 * 1. USER LOGIN ACCOUNTS in `users` are 100% PROTECTED and will NEVER be touched or modified.
 * 2. By default (or with `--dry-run`), this script runs in SIMULATION MODE (zero database modifications).
 * 3. With `--execute`, an automatic timestamped JSON backup of all target documents is saved
 *    to `server/scripts/backups/` BEFORE any deletion occurs.
 *
 * Usage:
 *   Dry-Run Simulation (Default - Safe inspection, defaults to `leads` collection):
 *     node server/scripts/cleanNitaDaxeshConvertToPoLeads.js --dry-run
 *
 *   Dry-Run with runtime collections:
 *     node server/scripts/cleanNitaDaxeshConvertToPoLeads.js --dry-run --leads,deals
 *     node server/scripts/cleanNitaDaxeshConvertToPoLeads.js --dry-run --collections=leads,deals
 *
 *   Live Execution (Creates automated backup first, then deletes matched records):
 *     node server/scripts/cleanNitaDaxeshConvertToPoLeads.js --execute
 */

const path = require('path')
const fs = require('fs')
const dotenv = require('dotenv')
const mongoose = require('mongoose')

dotenv.config({ path: path.join(__dirname, '../.env') })
const { connectDatabase } = require('../config/db')
const { getMongoModel } = require('../models/mongoModels')

const TARGET_PROFILES = [
  {
    canonicalName: 'Nita Bhavsar',
    email: 'mkt@swatiswitchgears.com',
    query: {
      $or: [
        { ownerEmail: /^mkt@swatiswitchgears\.com$/i },
        { accountOwnerEmail: /^mkt@swatiswitchgears\.com$/i },
        { createdByEmail: /^mkt@swatiswitchgears\.com$/i },
        { ownerName: /nita\s*bhavsar/i },
        { accountOwner: /nita\s*bhavsar/i },
        { createdByUserName: /nita\s*bhavsar/i },
        { ownerCode: 1001 },
        { ownerCode: '1001' },
        { accountOwnerCode: 1001 },
        { accountOwnerCode: '1001' },
      ],
    },
  },
  {
    canonicalName: 'Daxesh Rohit',
    email: 'sales.mumbai@swatiswitchgears.com',
    query: {
      $or: [
        { ownerEmail: /^sales\.mumbai@swatiswitchgears\.com$/i },
        { accountOwnerEmail: /^sales\.mumbai@swatiswitchgears\.com$/i },
        { createdByEmail: /^sales\.mumbai@swatiswitchgears\.com$/i },
        { ownerName: /daxesh\s*rohit/i },
        { accountOwner: /daxesh\s*rohit/i },
        { createdByUserName: /daxesh\s*rohit/i },
      ],
    },
  },
]

const EXCLUDE_CONVERTED_FILTER = {
  $nor: [
    { status: /^converted$/i },
    { stage: /^converted$/i },
    { accountStatus: /^converted$/i },
    { accountState: /^converted$/i },
    { 'formData.status': /^converted$/i },
    { 'formData.stage': /^converted$/i },
    { 'formData.accountStatus': /^converted$/i },
  ],
}

const CONVERT_TO_PO_FILTER = {
  $and: [
    {
      $or: [
        { status: /^convert_to_po$/i },
        { accountStatus: /^convert_to_po$/i },
        { 'formData.status': /^convert_to_po$/i },
        { 'formData.accountStatus': /^convert_to_po$/i },
      ],
    },
    EXCLUDE_CONVERTED_FILTER,
  ],
}

const STAGED_FILTER = {
  $and: [
    {
      $or: [
        { status: /^staged$/i },
        { accountStatus: /^staged$/i },
        { 'formData.status': /^staged$/i },
        { 'formData.accountStatus': /^staged$/i },
      ],
    },
    EXCLUDE_CONVERTED_FILTER,
  ],
}

const STATUS_FILTER = {
  $and: [
    { $or: [CONVERT_TO_PO_FILTER, STAGED_FILTER] },
    EXCLUDE_CONVERTED_FILTER,
  ],
}

function parseArgs(argv) {
  const args = argv.slice(2)
  const isExecute = args.includes('--execute')
  const isDryRun = !isExecute || args.includes('--dry-run')
  const collections = []

  for (const arg of args) {
    if (arg === '--dry-run' || arg === '--execute') continue
    if (arg.startsWith('--collections=')) {
      const value = arg.slice('--collections='.length)
      for (const item of value.split(',')) {
        const trimmed = item.trim()
        if (trimmed) collections.push(trimmed)
      }
    } else if (arg.startsWith('--')) {
      const value = arg.slice(2)
      for (const item of value.split(',')) {
        const trimmed = item.trim()
        if (trimmed) collections.push(trimmed)
      }
    }
  }

  return {
    isExecute,
    isDryRun,
    collections: collections.length > 0 ? [...new Set(collections)] : ['leads'],
  }
}

function buildCombinedQuery() {
  return {
    $and: [
      { $or: TARGET_PROFILES.map((p) => p.query) },
      STATUS_FILTER,
    ],
  }
}

function renderTable(headers, rows) {
  const widths = headers.map((h, idx) => {
    const cellWidths = rows.map((r) => String(r[idx] ?? '').length)
    return Math.max(String(h).length, ...cellWidths)
  })

  const border = '+' + widths.map((w) => '-'.repeat(w + 2)).join('+') + '+'
  const formatRow = (row) =>
    '| ' + row.map((cell, idx) => String(cell ?? '').padEnd(widths[idx])).join(' | ') + ' |'

  const lines = [border, formatRow(headers), border]
  for (const row of rows) {
    lines.push(formatRow(row))
  }
  lines.push(border)
  return lines.join('\n')
}

function saveBackup(backupData) {
  const backupDir = path.join(__dirname, 'backups')
  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true })
  }
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-')
  const backupPath = path.join(backupDir, `cleanNitaDaxeshConvertToPo_${timestamp}.json`)
  fs.writeFileSync(backupPath, JSON.stringify(backupData, null, 2), 'utf8')
  return backupPath
}

async function run() {
  const { isDryRun, collections } = parseArgs(process.argv)

  console.log('=================================================================')
  console.log('  CLEANUP: convert_to_po (Nita Bhavsar & Daxesh Rohit)')
  console.log('=================================================================')
  console.log(`Mode               : ${isDryRun ? 'DRY-RUN SIMULATION (no changes)' : 'LIVE EXECUTION (will delete)'}`)
  console.log(`Target Collections : ${collections.join(', ')}`)
  console.log('=================================================================\n')

  try {
    await connectDatabase()
    console.log('Connected to MongoDB successfully.\n')

    // Section 1: All MongoDB Collections Overview
    const db = mongoose.connection.db
    const allCollectionInfos = await db.listCollections().toArray()
    const sortedNames = allCollectionInfos.map((c) => c.name).sort()
    const allCollectionRows = []

    for (const name of sortedNames) {
      const count = await db.collection(name).countDocuments({})
      allCollectionRows.push([name, count])
    }

    console.log('--- SECTION 1: ALL MONGODB COLLECTIONS OVERVIEW ---')
    console.log(renderTable(['Collection Name', 'Total Records'], allCollectionRows))
    console.log('')

    // Section 2: Target Cleanup Breakdown
    const combinedQuery = buildCombinedQuery()
    const backupPayload = {}
    const targetRows = []
    let totalMatched = 0
    let totalDeleted = 0

    for (const collectionName of collections) {
      const Model = getMongoModel(collectionName)
      const totalInCollection = await Model.countDocuments({})
      const matchedDocs = await Model.find(combinedQuery).lean()
      const matchedCount = matchedDocs.length
      totalMatched += matchedCount

      const nitaConvertToPo = await Model.countDocuments({
        $and: [TARGET_PROFILES[0].query, CONVERT_TO_PO_FILTER],
      })
      const nitaStaged = await Model.countDocuments({
        $and: [TARGET_PROFILES[0].query, STAGED_FILTER],
      })
      const daxeshConvertToPo = await Model.countDocuments({
        $and: [TARGET_PROFILES[1].query, CONVERT_TO_PO_FILTER],
      })
      const daxeshStaged = await Model.countDocuments({
        $and: [TARGET_PROFILES[1].query, STAGED_FILTER],
      })

      if (!isDryRun && matchedCount > 0) {
        backupPayload[collectionName] = matchedDocs
      }

      targetRows.push({
        collectionName,
        totalInCollection,
        matchedCount,
        nitaConvertToPo,
        nitaStaged,
        daxeshConvertToPo,
        daxeshStaged,
        deletedCount: 0,
        samples: matchedDocs.slice(0, 5),
      })
    }

    if (!isDryRun && totalMatched > 0) {
      const fullDbBackup = {}
      for (const name of sortedNames) {
        fullDbBackup[name] = await db.collection(name).find({}).toArray()
      }
      const backupPath = saveBackup(fullDbBackup)
      console.log(`Full database backup (all ${sortedNames.length} collections) saved to: ${backupPath}\n`)

      for (const row of targetRows) {
        if (row.matchedCount === 0) continue
        const Model = getMongoModel(row.collectionName)
        const result = await Model.deleteMany(combinedQuery)
        row.deletedCount = result.deletedCount || 0
        totalDeleted += row.deletedCount
      }
    }

    console.log('--- SECTION 2: TARGET CLEANUP BREAKDOWN (convert_to_po & staged) ---')
    console.log(
      renderTable(
        [
          'Collection',
          'Total Docs',
          'Matched',
          'Nita (convert_to_po)',
          'Nita (staged)',
          'Daxesh (convert_to_po)',
          'Daxesh (staged)',
          'Deleted',
        ],
        targetRows.map((r) => [
          r.collectionName,
          r.totalInCollection,
          r.matchedCount,
          r.nitaConvertToPo,
          r.nitaStaged,
          r.daxeshConvertToPo,
          r.daxeshStaged,
          isDryRun ? 0 : r.deletedCount,
        ])
      )
    )

    if (isDryRun) {
      for (const row of targetRows) {
        if (row.samples.length > 0) {
          console.log(`\n[${row.collectionName}] Sample matched documents (up to 5):`)
          for (const doc of row.samples) {
            console.log(
              `   * _id=${doc._id} | owner=${doc.ownerName || doc.accountOwner || doc.ownerEmail || 'N/A'} | status=${doc.status || doc.accountStatus || doc.formData?.status || 'N/A'}`
            )
          }
        }
      }
    }

    console.log('\n=================================================================')
    console.log(`Summary: Total Matched = ${totalMatched} | Total Deleted = ${isDryRun ? 0 : totalDeleted}`)
    console.log('=================================================================')

    await mongoose.disconnect()
    console.log('MongoDB disconnected successfully.')
    process.exit(0)
  } catch (err) {
    console.error('Cleanup failed:', err)
    process.exit(1)
  }
}

run()
