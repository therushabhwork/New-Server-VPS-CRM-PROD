require('dotenv').config()
const { MongoClient } = require('mongodb')

const main = async () => {
  const uri = process.env.MONGODB_URI || process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/crm'
  const client = new MongoClient(uri)
  try {
    await client.connect()
    const db = client.db()
    const docs = await db
      .collection('leads')
      .find({ status: 'commercial_offer', frontendDeleted: { $ne: true } })
      .sort({ updatedAt: -1 })
      .limit(15)
      .toArray()
    console.log(JSON.stringify(docs, null, 2))
  } finally {
    await client.close()
  }
}

main().catch((err) => {
  console.error(err.message)
  process.exit(1)
})
