const fs = require('fs');
const path = require('path');
const { MongoClient } = require('mongodb');
const { validateMongoEnv } = require('../config/mongodb');

// Garante primeiro a sincronização local do CSV e js/data.js
require('./sync-local-bundle');

async function seedMongoDB() {
  const cfg = validateMongoEnv();
  const rootDir = path.resolve(__dirname, '..');

  const ranking = JSON.parse(
    fs.readFileSync(path.join(rootDir, 'data', 'canais_ranking_completo.json'), 'utf8')
  );
  const relational = JSON.parse(
    fs.readFileSync(path.join(rootDir, 'data', 'mozmedia_relational.json'), 'utf8')
  );

  const client = new MongoClient(cfg.uri, {
    appName: cfg.appName,
    serverSelectionTimeoutMS: 7000
  });

  try {
    await client.connect();
    const db = client.db(cfg.dbName);

    const colCanais = db.collection(cfg.collections.canais);
    const colOrgs = db.collection(cfg.collections.organizacoes);
    const colEstacoes = db.collection(cfg.collections.estacoes);
    const colOperadoras = db.collection(cfg.collections.operadoras);

    await Promise.all([
      colCanais.deleteMany({}),
      colOrgs.deleteMany({}),
      colEstacoes.deleteMany({}),
      colOperadoras.deleteMany({})
    ]);

    const [resC, resO, resE, resOp] = await Promise.all([
      colCanais.insertMany(ranking.canais),
      colOrgs.insertMany(relational.organizacoes),
      colEstacoes.insertMany(relational.estacoes_canais),
      colOperadoras.insertMany(relational.operadoras_distribuicao)
    ]);

    await Promise.all([
      colCanais.createIndex({ rank: 1 }, { unique: true }),
      colCanais.createIndex({ tipo: 1, natureza: 1 }),
      colOrgs.createIndex({ org_id: 1 }, { unique: true }),
      colEstacoes.createIndex({ canal_id: 1 }, { unique: true }),
      colOperadoras.createIndex({ operadora_id: 1 }, { unique: true })
    ]);

    console.log(
      `MongoDB '${cfg.dbName}' sincronizado: ${resC.insertedCount} canais ordenados (1.º ao 42.º), ${resO.insertedCount} grupos e ${resOp.insertedCount} operadoras TV.`
    );
  } finally {
    await client.close();
  }
}

seedMongoDB().catch((err) => {
  console.error('Aviso MongoDB Atlas (verifique IP Access List):', err.message);
  process.exit(1);
});
