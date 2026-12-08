const http = require('http');
const fs = require('fs');
const path = require('path');
const { MongoClient } = require('mongodb');
const { validateMongoEnv } = require('./config/mongodb');
const { askSystemAssistant, getLLMConfig } = require('./config/ai-assistant');

const cfg = validateMongoEnv();
const ROOT_DIR = __dirname;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.csv': 'text/csv; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon'
};

let client = null;
let db = null;
let cachedContext = null;

async function getDb() {
  if (db) return db;
  client = new MongoClient(cfg.uri, {
    appName: cfg.appName,
    serverSelectionTimeoutMS: 8000
  });
  await client.connect();
  db = client.db(cfg.dbName);
  return db;
}

async function getSystemDataContext() {
  if (cachedContext) return cachedContext;
  const database = await getDb();
  const [metricasDocs, canaisDocs] = await Promise.all([
    database.collection(cfg.collections.metricas).find({}, { projection: { _id: 0 } }).sort({ id_registo: 1 }).toArray(),
    database.collection(cfg.collections.canais).find({}, { projection: { _id: 0 } }).sort({ ordem_relevancia_setorial: 1 }).toArray()
  ]);
  cachedContext = { metricasDocs, canaisDocs };
  return cachedContext;
}

function readBodyJSON(req, maxBytes = 32768) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > maxBytes) {
        req.destroy();
        reject(new Error('Payload demasiado grande.'));
      }
    });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (_) {
        reject(new Error('JSON inválido.'));
      }
    });
    req.on('error', reject);
  });
}

function sendJSON(res, statusCode, payload) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(JSON.stringify(payload));
}

const server = http.createServer(async (req, res) => {
  try {
    const reqUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const pathname = reqUrl.pathname;

    // Estado da conexão MongoDB + Modelo IA
    if (pathname === '/api/health' && req.method === 'GET') {
      const database = await getDb();
      const [metricasCount, canaisCount] = await Promise.all([
        database.collection(cfg.collections.metricas).countDocuments(),
        database.collection(cfg.collections.canais).countDocuments()
      ]);
      const llm = getLLMConfig();
      return sendJSON(res, 200, {
        status: 'connected',
        database: cfg.dbName,
        cluster: cfg.cluster,
        collections: {
          [cfg.collections.metricas]: metricasCount,
          [cfg.collections.canais]: canaisCount
        },
        ai: {
          model: llm.model,
          provider: llm.provider,
          apiKeyConfigured: Boolean(llm.apiKey),
          scope: 'system-only'
        }
      });
    }

    // Endpoint do Assistente IA (gpt-oss-20b restrito ao sistema)
    if (pathname === '/api/chat' && req.method === 'POST') {
      const body = await readBodyJSON(req);
      const { metricasDocs, canaisDocs } = await getSystemDataContext();
      const result = await askSystemAssistant({
        message: body.message,
        mode: body.mode,
        history: body.history,
        metricasDocs,
        canaisDocs
      });
      return sendJSON(res, 200, result);
    }

    if (pathname === '/api/metricas' && req.method === 'GET') {
      const { metricasDocs } = await getSystemDataContext();
      return sendJSON(res, 200, { source: 'mongodb', database: cfg.dbName, data: metricasDocs });
    }

    if (pathname === '/api/canais' && req.method === 'GET') {
      const { canaisDocs } = await getSystemDataContext();
      return sendJSON(res, 200, { source: 'mongodb', database: cfg.dbName, data: canaisDocs });
    }

    // Servidor de ficheiros estáticos da Dashboard
    const safeRelPath = pathname === '/' ? '/index.html' : pathname;
    const resolvedPath = path.resolve(ROOT_DIR, '.' + decodeURIComponent(safeRelPath));

    const baseName = path.basename(resolvedPath);
    if (!resolvedPath.startsWith(ROOT_DIR) || baseName.startsWith('.env') || resolvedPath.includes(path.sep + '.git')) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Acesso negado.');
    }

    if (!fs.existsSync(resolvedPath) || fs.statSync(resolvedPath).isDirectory()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Ficheiro não encontrado.');
    }

    const ext = path.extname(resolvedPath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': contentType });
    fs.createReadStream(resolvedPath).pipe(res);
  } catch (err) {
    sendJSON(res, 500, { status: 'error', message: err.message });
  }
});

server.listen(cfg.port, () => {
  const llm = getLLMConfig();
  console.log(`Dashboard, API MongoDB & Assistente (${llm.model}) em: http://localhost:${cfg.port}`);
});

process.on('SIGINT', async () => {
  if (client) await client.close();
  process.exit(0);
});
