/**
 * Utilitário partilhado RFC-4180 de parsing CSV e classificação de domínio de audiência
 * Elimina duplicação de parsing no backend e scripts de seed.
 */

function parseCSV(text) {
  const clean = String(text || '').replace(/^\uFEFF/, '').trim();
  if (!clean) return [];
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

/**
 * Classifica rigorosamente cada indicador entre Audiência Broadcast, Presença Digital,
 * Publicidade/Atenção e Infraestrutura/Evolução para impedir confusão metodológica.
 */
function classifyMetricDomain(m) {
  const dim = String(m.dimensao_analise || '');
  const cat = String(m.macro_categoria || '');
  if (dim.includes('Atenção Publicitária') || dim.includes('Segmentação')) {
    return 'Publicidade_Investimento';
  }
  if (
    dim.includes('Inscritos') ||
    dim.includes('Alcance Digital de Plataforma') ||
    (dim.includes('Quota de Tráfego') && cat === 'Digital e Internet') ||
    dim.includes('Evolução Digital')
  ) {
    return 'Presenca_Digital';
  }
  if (dim.includes('Posse') || dim.includes('Infraestrutura') || dim.includes('Evolução Histórica')) {
    return 'Infraestrutura_Historico';
  }
  return 'Audiencia_Broadcast';
}

module.exports = {
  parseCSV,
  classifyMetricDomain
};
