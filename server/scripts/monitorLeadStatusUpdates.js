require('dotenv').config()
const { MongoClient } = require('mongodb')

const POLL_INTERVAL_MS = 2000

const PROJECTION = {
  _id: 1,
  legacyId: 1,
  id: 1,
  accountNumber: 1,
  accountName: 1,
  projectName: 1,
  status: 1,
  stage: 1,
  accountStatus: 1,
  accountState: 1,
  updatedAt: 1,
}

const formatSnapshot = (doc) => ({
  _id: String(doc._id),
  id: doc.legacyId ?? doc.id ?? null,
  accountNumber: doc.accountNumber || null,
  accountName: doc.accountName || null,
  projectName: doc.projectName || null,
  status: doc.status || null,
  stage: doc.stage || null,
  accountStatus: doc.accountStatus || null,
  accountState: doc.accountState || null,
  updatedAt: doc.updatedAt || null,
})

const main = async () => {
  const uri = process.env.MONGODB_URI || process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/crm'
  const client = new MongoClient(uri)
  await client.connect()
  const db = client.db()
  const leads = db.collection('leads')

  const snapshotById = new Map()
  const initialDocs = await leads
    .find({ frontendDeleted: { $ne: true } })
    .project(PROJECTION)
    .toArray()

  for (const doc of initialDocs) {
    snapshotById.set(String(doc._id), formatSnapshot(doc))
  }

  let lastCheckedAt = new Date().toISOString()
  console.log(`[MONITOR] Loaded ${snapshotById.size} leads. Watching for updates after ${lastCheckedAt} (polling every ${POLL_INTERVAL_MS}ms)...`)

  const poll = async () => {
    try {
      const nowIso = new Date().toISOString()
      const updatedDocs = await leads
        .find({
          frontendDeleted: { $ne: true },
          updatedAt: { $gt: lastCheckedAt },
        })
        .sort({ updatedAt: 1 })
        .project(PROJECTION)
        .toArray()

      if (updatedDocs.length > 0) {
        console.log(`\n[MONITOR ${nowIso}] ${updatedDocs.length} lead(s) updated:`)
        for (const doc of updatedDocs) {
          const key = String(doc._id)
          const before = snapshotById.get(key) || null
          const after = formatSnapshot(doc)
          console.log(JSON.stringify({ before, after }, null, 2))
          snapshotById.set(key, after)
        }
        const maxUpdatedAt = updatedDocs[updatedDocs.length - 1].updatedAt
        if (maxUpdatedAt && maxUpdatedAt > lastCheckedAt) {
          lastCheckedAt = maxUpdatedAt
        }
      }
    } catch (err) {
      console.error('[MONITOR] Poll error:', err.message)
    }
  }

  const timer = setInterval(poll, POLL_INTERVAL_MS)

  const shutdown = async () => {
    clearInterval(timer)
    await client.close()
    console.log('\n[MONITOR] Stopped.')
    process.exit(0)
  }

  process.on('SIGINT', shutdown)
  process.on('SIGTERM', shutdown)
}

main().catch((err) => {
  console.error('[MONITOR] Fatal error:', err.message)
  process.exit(1)
})
