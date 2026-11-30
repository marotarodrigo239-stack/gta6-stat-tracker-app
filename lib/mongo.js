import { MongoClient } from 'mongodb'

// Cache mongo client across hot reloads in dev
let cached = global._gta6MongoCache
if (!cached) {
  cached = global._gta6MongoCache = { client: null, db: null, promise: null }
}

export async function getDb() {
  if (cached.db) return cached.db
  if (!cached.promise) {
    const client = new MongoClient(process.env.MONGO_URL)
    cached.promise = client.connect().then(c => {
      cached.client = c
      cached.db = c.db(process.env.DB_NAME || 'gta6stattracker')
      return cached.db
    })
  }
  return cached.promise
}
