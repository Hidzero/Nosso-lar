import { MongoClient } from "mongodb";

export async function getMongoClient() {
  const uri = process.env.MONGODB_URI;
  const databaseName = process.env.MONGODB_DB;
  if (!uri || !databaseName) {
    throw new Error("Configure MONGODB_URI e MONGODB_DB.");
  }

  let clientPromise = globalThis.mongoClientPromise;
  if (!clientPromise) {
    const client = new MongoClient(uri, {
      // Uma app pessoal no Vercel, usada por duas pessoas, precisa de poucas conexões por instância.
      maxPoolSize: 5,
      // Libera conexões ociosas entre invocações serverless.
      maxIdleTimeMS: 30_000,
    });
    clientPromise = client.connect();
    globalThis.mongoClientPromise = clientPromise;
  }

  return clientPromise;
}

export async function getTasksCollection() {
  const client = await getMongoClient();
  return client.db(process.env.MONGODB_DB).collection("tasks");
}
