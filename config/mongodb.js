const path = require('path');
const fs = require('fs');

// Carrega o .env local do projeto com prioridade sobre variáveis globais antigas do sistema
const envPath = path.resolve(__dirname, '..', '.env');
if (fs.existsSync(envPath)) {
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    process.env[key] = val;
  }
}

const mongoConfig = {
  uri: process.env.MONGODB_URI,
  user: process.env.MONGODB_USERNAME || process.env.MONGODB_USER,
  cluster: process.env.MONGODB_CLUSTER,
  dbName: process.env.MONGODB_DB_NAME || 'bestchaneldb',
  appName: process.env.MONGODB_APP_NAME || 'Cluster0',
  collections: {
    metricas: process.env.MONGODB_COLLECTION_METRICAS || 'meios_comunicacao_metricas',
    canais: process.env.MONGODB_COLLECTION_CANAIS || 'catalogo_canais',
    organizacoes: process.env.MONGODB_COLLECTION_ORGS || 'organizacoes_grupos',
    estacoes: process.env.MONGODB_COLLECTION_ESTACOES || 'estacoes_canais',
    operadoras: process.env.MONGODB_COLLECTION_OPERADORAS || 'operadoras_distribuicao'
  },
  port: Number(process.env.PORT) || 3000
};

function validateMongoEnv() {
  if (!mongoConfig.uri) {
    throw new Error(
      'Variável MONGODB_URI não encontrada. Verifique se o ficheiro .env está configurado na raiz do projeto.'
    );
  }
  return mongoConfig;
}

module.exports = {
  mongoConfig,
  validateMongoEnv
};
