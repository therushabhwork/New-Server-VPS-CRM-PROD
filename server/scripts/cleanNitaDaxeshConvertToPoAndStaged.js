/**
 * Standalone Cleanup Utility for `convert_to_po` and `staged` Records
 * Target Owners: Nita Bhavsar (mkt@swatiswitchgears.com) & Daxesh Rohit (sales.mumbai@swatiswitchgears.com)
 *
 * IMPORTANT SAFETY RULES:
 * 1. USER LOGIN ACCOUNTS in `users` are 100% PROTECTED and will NEVER be touched or modified.
 * 2. By default (or with `--dry-run`), this script runs in SIMULATION MODE (zero database modifications).
 * 3. By default, this script targets the `leads` collection ONLY.
 *    `deals` is only targeted when explicitly passed (e.g., `--collections=deals` or `--collections=leads,deals`).
 * 4. With `--execute`, an automatic timestamped JSON backup of all target documents is saved
 *    to `server/scripts/backups/` BEFORE any deletion occurs.
 *
 * Usage:
 *   node server/scripts/cleanNitaDaxeshConvertToPoAndStaged.js --dry-run
 *   node server/scripts/cleanNitaDaxeshConvertToPoAndStaged.js --dry-run --collections=deals
 *   node server/scripts/cleanNitaDaxeshConvertToPoAndStaged.js --dry-run --leads,deals
 *   node server/scripts/cleanNitaDaxeshConvertToPoAndStaged.js --execute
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
        { ownerCode: 1004 },
        { ownerCode: '1004' },
        { ownerCode: 1005 },
        { ownerCode: '1005' },
      ],
    },
  },
]

const CONVERT_TO_PO_STATUS_QUERY = {
  $or: [
    { status: /^convert_to_po$/i },
    { accountStatus: /^convert_to_po$/i },
    { dealStatus: /^convert_to_po$/i },
    { stage: /^convert_to_po$/i },
    { status: /^po\s*converted$/i },
    { accountStatus: /^po\s*converted$/i },
    { dealStatus: /^po\s*converted$/i },
    { stage: /^po\s*converted$/i },
    { status: /^convert\s*to\s*po$/i },
    { accountStatus: /^convert\s*to\s*po$/i },
    { dealStatus: /^convert\s*to\s*po$/i },
    { stage: /^convert\s*to\s*po$/i },
  ],
}

const STAGED_STATUS_QUERY = {
  $or: [
    { status: /^staged$/i },
    { accountStatus: /^staged$/i },
    { dealStatus: /^staged$/i },
    { stage: /^staged$/i },
  ],
}

const COMBINED_STATUS_QUERY = {
  $or: [
    ...CONVERT_TO_PO_STATUS_QUERY.$or,
    ...STAGED_STATUS_QUERY.$or,
  ],
}

function parseArgs(argv) {
  const isExecute = argv.includes('--execute')
  const collections = new Set()

  for (const arg of argv) {
    if (arg.startsWith('--collections=')) {
      const raw = arg.slice('--collections='.length)
      raw.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean).forEach((c) => collections.add(c))
    } else if (arg.startsWith('--') && !['--dry-run', '--execute'].includes(arg)) {
      const raw = arg.slice(2)
      raw.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean).forEach((c) => {
        if (c === 'leads' || c === 'deals') collections.add(c)
      })
    }
  }

  if (collections.size === 0) {
    collections.add('leads')
  }

  return {
    isExecute,
    isDryRun: !isExecute,
    targetCollections: Array.from(collections),
  }
}

async function printOverviewCounts() {
  const overviewCollections = ['accounts', 'leads', 'deals', 'customers']
  console.log('\n=== Collection Overview Counts ===')
  for (const name of overviewCollections) {
    try {
      const Model = getMongoModel(name)
      const count = await Model.countDocuments({})
      console.log(`  ${name}: ${count}`)
      for (const profile of TARGET_PROFILES) {
        const convertToPoCount = await Model.countDocuments({
          $and: [profile.query, CONVERT_TO_PO_STATUS_QUERY],
        })
        const stagedCount = await Model.countDocuments({
          $and: [profile.query, STAGED_STATUS_QUERY],
        })
        const total = convertToPoCount + stagedCount
        console.log(
          `    - ${profile.canonicalName} (${profile.email}): convert_to_po=${convertToPoCount}, staged=${stagedCount}, total=${total}`
        )
      }
    } catch (err) {
      console.log(`  ${name}: (error: ${err.message})`)
    }
  }
}

async function run() {
  const { isExecute, isDryRun, targetCollections } = parseArgs(process.argv.slice(2))

  console.log('====================================================')
  console.log(`Mode: ${isExecute ? 'EXECUTE (LIVE DELETE)' : 'DRY-RUN (SIMULATION ONLY)'}`)
  console.log(`Target Collections: ${targetCollections.join(', ')}`)
  console.log('====================================================')

  await connectDatabase()
  await printOverviewCounts()

  const backupPayload = {}
  let totalMatched = 0
  let totalDeleted = 0

  for (const collectionName of targetCollections) {
    const Model = getMongoModel(collectionName)
    console.log(`\n--- Inspecting collection: ${collectionName} ---`)

    const collectionBackupDocs = []

    for (const profile of TARGET_PROFILES) {
      const convertToPoCount = await Model.countDocuments({
        $and: [profile.query, CONVERT_TO_PO_STATUS_QUERY],
      })
      const stagedCount = await Model.countDocuments({
        $and: [profile.query, STAGED_STATUS_QUERY],
      })
      const combinedQuery = {
        $and: [profile.query, COMBINED_STATUS_QUERY],
      }
      const combinedCount = await Model.countDocuments(combinedQuery)
      totalMatched += combinedCount

      console.log(
        `  ${profile.canonicalName} (${profile.email}): convert_to_po=${convertToPoCount}, staged=${stagedCount}, total=${combinedCount}`
      )

      if (isExecute && combinedCount > 0) {
        const docs = await Model.find(combinedQuery).lean()
        collectionBackupDocs.push(...docs)
      }
    }

    if (isExecute && collectionBackupDocs.length > 0) {
      backupPayload[collectionName] = collectionBackupDocs
    }
  }

  if (isExecute) {
    if (totalMatched === 0) {
      console.log('\nNo matching records found to delete.')
    } else {
      const backupDir = path.join(__dirname, 'backups')
      fs.mkdirSync(backupDir, { recursive: true })
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-')
      const backupPath = path.join(backupDir, `cleanNitaDaxeshConvertToPoAndStaged_${timestamp}.json`)
      fs.writeFileSync(backupPath, JSON.stringify(backupPayload, null, 2), 'utf8')
      console.log(`\nBackup saved to: ${backupPath}`)

      for (const collectionName of targetCollections) {
        const Model = getMongoModel(collectionName)
        for (const profile of TARGET_PROFILES) {
          const res = await Model.deleteMany({
            $and: [profile.query, COMBINED_STATUS_QUERY],
          })
          totalDeleted += res.deletedCount || 0
          console.log(
            `  Deleted from ${collectionName} for ${profile.canonicalName}: ${res.deletedCount || 0}`
          )
        }
      }
      console.log(`\nTotal deleted: ${totalDeleted}`)
    }
  } else {
    console.log(`\n[DRY-RUN] Total matched records across (${targetCollections.join(', ')}): ${totalMatched}`)
    console.log('Re-run with --execute to create a backup and delete matched records.')
  }

  await mongoose.disconnect()
}

run().catch(async (err) => {
  console.error('Script failed:', err)
  try {
    await mongoose.disconnect()
  } catch (_) {}
  process.exit(1)
})
