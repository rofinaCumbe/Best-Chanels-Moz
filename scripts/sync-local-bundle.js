const fs = require('fs');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');
const ranking = JSON.parse(
  fs.readFileSync(path.join(rootDir, 'data', 'canais_ranking_completo.json'), 'utf8')
);
const relational = JSON.parse(
  fs.readFileSync(path.join(rootDir, 'data', 'mozmedia_relational.json'), 'utf8')
);

const headers = [
  'rank',
  'canal_id',
  'nome',
  'tipo',
  'natureza',
  'grupo',
  'ano_fundacao',
  'provincia',
  'sinal_distribuicao',
  'metrica_consumo',
  'porque_consumido',
  'fonte',
  'website'
];

function esc(v) {
  const s = String(v ?? '');
  return s.includes(',') || s.includes('"') || s.includes('\n')
    ? '"' + s.replace(/"/g, '""') + '"'
    : s;
}

const csvLines = [headers.join(',')].concat(
  ranking.canais.map((c) => headers.map((h) => esc(c[h])).join(','))
);
const csvOut = csvLines.join('\n');

fs.writeFileSync(
  path.join(rootDir, 'catalogo_canais_mocambique_classificacao.csv'),
  '\uFEFF' + csvOut,
  'utf8'
);

const jsBundle =
  '// Auto-sincronizado: 42 Canais Específicos (1.º ao 42.º) + Dados Relacionais\n' +
  'window.EMBEDDED_RANKING_CANAIS = ' +
  JSON.stringify(ranking.canais) +
  ';\n' +
  'window.EMBEDDED_RELATIONAL_DB = ' +
  JSON.stringify(relational) +
  ';\n';

fs.writeFileSync(path.join(rootDir, 'js', 'data.js'), jsBundle, 'utf8');
console.log(
  `Sincronizados ${ranking.canais.length} canais específicos (#1 ${ranking.canais[0].nome} -> #${ranking.canais.length} ${ranking.canais[ranking.canais.length - 1].nome})`
);
