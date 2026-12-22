/**
 * Standalone Utility: Backfill Missing/Mismatched `companyId` on Leads
 * Dynamically resolves each user's `companyId` from the `users` collection (no hardcoding).
 *
 * Usage:
 *   Dry-Run Simulation (Default):
 *     node server/scripts/fixImportedLeadsCompanyId.js --dry-run
 *
 *   Live Execution:
 *     node server/scripts/fixImportedLeadsCompanyId.js --execute
 */

const path = require('path')
const dotenv = require('dotenv')
const mongoose = require('mongoose')

dotenv.config({ path: path.join(__dirname, '../.env') })
const { connectDatabase } = require('../config/db')
const { getMongoModel } = require('../models/mongoModels')

const isExecute = process.argv.includes('--execute')
const isDryRun = !isExecute || process.argv.includes('--dry-run')

async function run() {
  console.log('=================================================================')
  console.log('  BACKFILL: Missing/Mismatched companyId on Leads (Dynamic)')
  console.log('=================================================================')
  console.log(`Mode: ${isDryRun ? 'DRY-RUN SIMULATION (no changes)' : 'LIVE EXECUTION'}`)
  console.log('-----------------------------------------------------------------')

  try {
    await connectDatabase()
    console.log('Connected to MongoDB successfully.\n')

    const User = getMongoModel('users')
    const Lead = getMongoModel('leads')

    const users = await User.find({}).select('_id id legacyId companyId name email').lean()
    const userCompanyMap = new Map()

    for (const u of users) {
      if (!u.companyId) continue
      const cid = String(u.companyId)
      if (u._id) userCompanyMap.set(String(u._id), cid)
      if (u.id !== undefined && u.id !== null) userCompanyMap.set(String(u.id), cid)
      if (u.legacyId !== undefined && u.legacyId !== null) userCompanyMap.set(String(u.legacyId), cid)
    }

    console.log(`Loaded ${users.length} user(s) with ${userCompanyMap.size} ID-to-companyId mappings.`)

    const leads = await Lead.find({
      $or: [
        { companyId: { $exists: false } },
        { companyId: null },
        { companyId: '' },
      ],
    })
      .select('_id ownerUserId assignedTo createdBy companyId ownerName')
      .lean()

    console.log(`Found ${leads.length} lead(s) with missing/empty companyId.`)

    let matchedForUpdate = 0
    let updatedCount = 0

    for (const lead of leads) {
      const ownerKey =
        (lead.ownerUserId !== undefined && lead.ownerUserId !== null && String(lead.ownerUserId)) ||
        (lead.assignedTo !== undefined && lead.assignedTo !== null && String(lead.assignedTo)) ||
        (lead.createdBy !== undefined && lead.createdBy !== null && String(lead.createdBy)) ||
        ''

      const targetCompanyId = ownerKey ? userCompanyMap.get(ownerKey) : null
      if (!targetCompanyId) continue

      matchedForUpdate++
      if (isDryRun) {
        if (matchedForUpdate <= 10) {
          console.log(`   * _id=${lead._id} | owner=${lead.ownerName || ownerKey} | -> companyId=${targetCompanyId}`)
        }
      } else {
        await Lead.updateOne({ _id: lead._id }, { $set: { companyId: targetCompanyId } })
        updatedCount++
      }
    }

    console.log('-----------------------------------------------------------------')
    console.log('Summary:')
    console.log(`  Leads resolvable to a user companyId : ${matchedForUpdate}`)
    console.log(`  Leads updated                        : ${isDryRun ? 0 : updatedCount}`)
    console.log('=================================================================')

    await mongoose.disconnect()
    console.log('MongoDB disconnected successfully.')
    process.exit(0)
  } catch (err) {
    console.error('Backfill failed:', err)
    process.exit(1)
  }
}

run()
