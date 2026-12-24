require('dotenv').config()
const { MongoClient } = require('mongodb')

const parseAccountNameArg = (argv) => {
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    if (arg.startsWith('--accountName=')) {
      return arg.slice('--accountName='.length).trim()
    }
    if (arg === '--accountName' && argv[i + 1]) {
      return String(argv[i + 1]).trim()
    }
  }
  return ''
}

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const main = async () => {
  const accountName = parseAccountNameArg(process.argv.slice(2))
  if (!accountName) {
    console.error('Usage: node server/scripts/checkKevalLeadsByAccountName.js --accountName="Test Abc"')
    process.exit(1)
  }

  const uri = process.env.MONGODB_URI || process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/crm'
  const client = new MongoClient(uri)

  try {
    await client.connect()
    const db = client.db()
    const nameRegex = new RegExp(escapeRegex(accountName), 'i')
    const kevalRegex = /keval\s*v\s*shah/i

    const filter = {
      frontendDeleted: { $ne: true },
      $and: [
        {
          $or: [
            { accountOwner: kevalRegex },
            { ownerName: kevalRegex },
            { accountOwnerName: kevalRegex },
            { assignedUserName: kevalRegex },
            { accountOwnerCode: 1015 },
            { assignedTo: 16 },
          ],
        },
        {
          $or: [
            { accountName: nameRegex },
            { name: nameRegex },
            { customerName: nameRegex },
            { 'formData.accountName': nameRegex },
          ],
        },
      ],
    }

    const docs = await db
      .collection('leads')
      .find(filter)
      .sort({ updatedAt: -1, legacyId: -1 })
      .toArray()

    console.log(`Found ${docs.length} matching lead(s) for Keval V Shah with accountName matching "${accountName}":\n`)

    const formatted = docs.map((doc) => ({
      _id: String(doc._id),
      id: doc.legacyId ?? doc.id ?? null,
      accountNumber: doc.accountNumber || doc.formData?.accountNumber || null,
      accountName: doc.accountName || doc.name || doc.customerName || null,
      projectName: doc.projectName || doc.dealName || doc.formData?.projectName || null,
      status: doc.status || null,
      stage: doc.stage || null,
      accountStatus: doc.accountStatus || null,
      accountState: doc.accountState || null,
      accountOwner: doc.accountOwner || doc.ownerName || null,
      updatedAt: doc.updatedAt || null,
    }))

    console.log(JSON.stringify(formatted, null, 2))
  } finally {
    await client.close()
  }
}

main().catch((err) => {
  console.error('Error:', err.message)
  process.exit(1)
})
