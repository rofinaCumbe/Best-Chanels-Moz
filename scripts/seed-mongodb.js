const fs = require('fs');
const path = require('path');
const { MongoClient } = require('mongodb');
const { validateMongoEnv } = require('../config/mongodb');

function parseCSV(text) {
  const clean = text.replace(/^\uFEFF/, '').trim();
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    const next = clean[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
      i++;
    } else if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  const headers = rows[0];
  return rows.slice(1).map((cols) => {
    const doc = {};
    headers.forEach((h, idx) => {
      const raw = cols[idx] !== undefined ? cols[idx] : '';
      if (['id_registo', 'ano_relatorio', 'ano_dados', 'ordem_relevancia_setorial'].includes(h)) {
        doc[h] = Number(raw);
      } else if (h === 'valor') {
        doc[h] = parseFloat(raw);
      } else {
        doc[h] = raw;
      }
    });
    return doc;
  });
}

async function seedMongoDB() {
  const cfg = validateMongoEnv();
  const rootDir = path.resolve(__dirname, '..');

  const metricasDocs = parseCSV(
    fs.readFileSync(path.join(rootDir, 'dataset_meios_comunicacao_mocambique_limpo.csv'), 'utf8')
  );
  const canaisDocs = parseCSV(
    fs.readFileSync(path.join(rootDir, 'catalogo_canais_mocambique_classificacao.csv'), 'utf8')
  );

  const client = new MongoClient(cfg.uri, {
    appName: cfg.appName,
    serverSelectionTimeoutMS: 7000
  });

  try {
    await client.connect();
    const db = client.db(cfg.dbName);

    const colMetricas = db.collection(cfg.collections.metricas);
    const colCanais = db.collection(cfg.collections.canais);

    await colMetricas.deleteMany({});
    await colCanais.deleteMany({});

    const resMetricas = await colMetricas.insertMany(metricasDocs);
    const resCanais = await colCanais.insertMany(canaisDocs);

    await colMetricas.createIndex({ id_registo: 1 }, { unique: true });
    await colMetricas.createIndex({ macro_categoria: 1, dimensao_analise: 1 });
    await colCanais.createIndex({ ordem_relevancia_setorial: 1 }, { unique: true });
    await colCanais.createIndex({ macro_categoria: 1 });

    console.log(
      `Importação concluída em '${cfg.dbName}': ${resMetricas.insertedCount} métricas em '${cfg.collections.metricas}' e ${resCanais.insertedCount} canais em '${cfg.collections.canais}'.`
    );
  } finally {
    await client.close();
  }
}

seedMongoDB().catch((err) => {
  console.error('Erro ao importar para o MongoDB:', err.message);
  process.exit(1);
});
