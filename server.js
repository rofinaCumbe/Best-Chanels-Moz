const http = require('http');
const fs = require('fs');
const path = require('path');
const { MongoClient } = require('mongodb');
const { validateMongoEnv } = require('./config/mongodb');
const { askSystemAssistant, getLLMConfig } = require('./config/ai-assistant');

const cfg = validateMongoEnv();
const ROOT_DIR = __dirname;
const CACHE_TTL_MS = 5 * 60 * 1000;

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
let cacheExpiresAt = 0;

function loadLocalVerifiedData() {
  const rankingFile = JSON.parse(
    fs.readFileSync(path.join(ROOT_DIR, 'data', 'canais_ranking_completo.json'), 'utf8')
  );
  const relational = JSON.parse(
    fs.readFileSync(path.join(ROOT_DIR, 'data', 'mozmedia_relational.json'), 'utf8')
  );
  return {
    canaisRanking: rankingFile.canais,
    organizacoesDocs: relational.organizacoes,
    estacoesDocs: relational.estacoes_canais,
    operadorasDocs: relational.operadoras_distribuicao
  };
}

function computeRelationalAnalytics(organizacoesDocs, estacoesDocs, operadorasDocs) {
  const opMap = Object.fromEntries(operadorasDocs.map((o) => [o.operadora_id, o]));

  const gruposResumo = organizacoesDocs.map((org) => {
    const owned = estacoesDocs.filter((e) => e.org_id === org.org_id);
    const tvs = owned.filter((e) => e.tipo_meio === 'Televisão');
    const radios = owned.filter((e) => e.tipo_meio === 'Rádio');
    const imprensa = owned.filter((e) => e.tipo_meio === 'Imprensa');
    const opIds = [...new Set(tvs.flatMap((t) => t.operadoras_ids || []))];
    const streamings = [...new Set(owned.flatMap((e) => e.servicos_streaming || []))];

    return {
      org_id: org.org_id,
      nome_comercial: org.nome_comercial,
      nome_oficial: org.nome_oficial,
      natureza: org.natureza,
      provincia: org.provincia,
      ano_fundacao: org.ano_fundacao,
      total_tv: tvs.length,
      total_radio: radios.length,
      total_imprensa: imprensa.length,
      canais_digitais_proprios: org.canais_digitais_proprios || 0,
      operadoras_count: opIds.length,
      operadoras_nomes: opIds.map((id) => opMap[id]?.nome_comercial || id),
      servicos_streaming: streamings,
      cobertura_geografica: org.cobertura_geografica
    };
  });

  const canaisTvOperadoras = estacoesDocs
    .filter((e) => e.tipo_meio === 'Televisão')
    .map((tv) => {
      const org = organizacoesDocs.find((o) => o.org_id === tv.org_id);
      return {
        canal_id: tv.canal_id,
        nome_comercial: tv.nome_comercial,
        grupo: org ? org.nome_comercial : tv.org_id,
        natureza: tv.natureza,
        operadoras_count: (tv.operadoras_ids || []).length,
        operadoras_ids: tv.operadoras_ids || [],
        servicos_streaming: tv.servicos_streaming || []
      };
    });

  return { gruposResumo, canaisTvOperadoras };
}

async function getDb() {
  if (db) return db;
  client = new MongoClient(cfg.uri, {
    appName: cfg.appName,
    serverSelectionTimeoutMS: 5000
  });
  await client.connect();
  db = client.db(cfg.dbName);
  return db;
}

async function getSystemDataContext(forceRefresh = false) {
  if (!forceRefresh && cachedContext && Date.now() < cacheExpiresAt) {
    return cachedContext;
  }

  const local = loadLocalVerifiedData();

  try {
    const database = await getDb();
    const [canaisDocs, organizacoesDocs, estacoesDocs, operadorasDocs] = await Promise.all([
      database.collection(cfg.collections.canais).find({}, { projection: { _id: 0 } }).sort({ rank: 1 }).toArray(),
      database.collection(cfg.collections.organizacoes).find({}, { projection: { _id: 0 } }).toArray(),
      database.collection(cfg.collections.estacoes).find({}, { projection: { _id: 0 } }).toArray(),
      database.collection(cfg.collections.operadoras).find({}, { projection: { _id: 0 } }).toArray()
    ]);

    const finalCanais =
      canaisDocs.length === local.canaisRanking.length && canaisDocs[0]?.rank
        ? canaisDocs
        : local.canaisRanking;
    const finalOrgs = organizacoesDocs.length > 0 ? organizacoesDocs : local.organizacoesDocs;
    const finalEstacoes = estacoesDocs.length > 0 ? estacoesDocs : local.estacoesDocs;
    const finalOps = operadorasDocs.length > 0 ? operadorasDocs : local.operadorasDocs;

    cachedContext = {
      source: 'mongodb',
      database: cfg.dbName,
      canaisRanking: finalCanais,
      organizacoesDocs: finalOrgs,
      estacoesDocs: finalEstacoes,
      operadorasDocs: finalOps,
      relacoes: computeRelationalAnalytics(finalOrgs, finalEstacoes, finalOps)
    };
    cacheExpiresAt = Date.now() + CACHE_TTL_MS;
    return cachedContext;
  } catch (_) {
    db = null;
    cachedContext = {
      source: 'local-verified',
      database: cfg.dbName,
      ...local,
      relacoes: computeRelationalAnalytics(
        local.organizacoesDocs,
        local.estacoesDocs,
        local.operadorasDocs
      )
    };
    cacheExpiresAt = Date.now() + 30000;
    return cachedContext;
  }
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
    const forceRefresh = reqUrl.searchParams.get('refresh') === '1';

    if (pathname === '/api/health' && req.method === 'GET') {
      const ctx = await getSystemDataContext(forceRefresh);
      const llm = getLLMConfig();
      return sendJSON(res, 200, {
        status: ctx.source === 'mongodb' ? 'connected' : 'verified-local',
        source: ctx.source,
        database: cfg.dbName,
        total_canais_especificos: ctx.canaisRanking.length,
        total_organizacoes: ctx.organizacoesDocs.length,
        total_operadoras_tv: ctx.operadorasDocs.length,
        ai: {
          model: llm.model,
          provider: llm.provider,
          scope: 'specific-channels-only'
        }
      });
    }

    if (pathname === '/api/bundle' && req.method === 'GET') {
      const ctx = await getSystemDataContext(forceRefresh);
      return sendJSON(res, 200, {
        source: ctx.source,
        database: ctx.database,
        canais: ctx.canaisRanking,
        organizacoes: ctx.organizacoesDocs,
        estacoes: ctx.estacoesDocs,
        operadoras: ctx.operadorasDocs,
        relacoes: ctx.relacoes
      });
    }

    if (pathname === '/api/canais' && req.method === 'GET') {
      const ctx = await getSystemDataContext(forceRefresh);
      return sendJSON(res, 200, { source: ctx.source, total: ctx.canaisRanking.length, data: ctx.canaisRanking });
    }

    if (pathname === '/api/chat' && req.method === 'POST') {
      const body = await readBodyJSON(req);
      const ctx = await getSystemDataContext(false);
      const result = await askSystemAssistant({
        message: body.message,
        mode: body.mode,
        history: body.history,
        canaisRanking: ctx.canaisRanking,
        organizacoesDocs: ctx.organizacoesDocs,
        operadorasDocs: ctx.operadorasDocs,
        relacoes: ctx.relacoes
      });
      return sendJSON(res, 200, result);
    }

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
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    fs.createReadStream(resolvedPath).pipe(res);
  } catch (err) {
    sendJSON(res, 500, { status: 'error', message: err.message });
  }
});

server.listen(cfg.port, () => {
  const llm = getLLMConfig();
  console.log(`MozMedia Pulse v2.1 (42 Canais Específicos + ${llm.model}) em: http://localhost:${cfg.port}`);
});

process.on('SIGINT', async () => {
  if (client) await client.close();
  process.exit(0);
});
