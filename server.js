const http = require('http');
const fs = require('fs');
const path = require('path');
const { MongoClient } = require('mongodb');
const { validateMongoEnv } = require('./config/mongodb');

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

    // Rotas da API MongoDB Atlas
    if (pathname === '/api/health') {
      const database = await getDb();
      const [metricasCount, canaisCount] = await Promise.all([
        database.collection(cfg.collections.metricas).countDocuments(),
        database.collection(cfg.collections.canais).countDocuments()
      ]);
      return sendJSON(res, 200, {
        status: 'connected',
        database: cfg.dbName,
        cluster: cfg.cluster,
        collections: {
          [cfg.collections.metricas]: metricasCount,
          [cfg.collections.canais]: canaisCount
        }
      });
    }

    if (pathname === '/api/metricas') {
      const database = await getDb();
      const docs = await database
        .collection(cfg.collections.metricas)
        .find({}, { projection: { _id: 0 } })
        .sort({ id_registo: 1 })
        .toArray();
      return sendJSON(res, 200, { source: 'mongodb', database: cfg.dbName, data: docs });
    }

    if (pathname === '/api/canais') {
      const database = await getDb();
      const docs = await database
        .collection(cfg.collections.canais)
        .find({}, { projection: { _id: 0 } })
        .sort({ ordem_relevancia_setorial: 1 })
        .toArray();
      return sendJSON(res, 200, { source: 'mongodb', database: cfg.dbName, data: docs });
    }

    // Servidor de ficheiros estáticos da Dashboard
    const safeRelPath = pathname === '/' ? '/index.html' : pathname;
    const resolvedPath = path.resolve(ROOT_DIR, '.' + decodeURIComponent(safeRelPath));

    // Bloqueia travessia de pastas e acesso a ficheiros sensíveis (.env, .git)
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
  console.log(`Dashboard & API MongoDB ativa em: http://localhost:${cfg.port}`);
});

process.on('SIGINT', async () => {
  if (client) await client.close();
  process.exit(0);
});
