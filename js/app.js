(function () {
  'use strict';

  let datasetRows = [];
  let catalogoRows = [];
  let charts = {};
  let csChartMode = 'penetracao'; // 'penetracao' | 'atencao'

  // Strict RFC-4180 CSV Parser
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
      } else {
        if (ch === '"') {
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
    }
    if (field.length > 0 || row.length > 0) {
      row.push(field);
      rows.push(row);
    }

    const headers = rows[0];
    return rows.slice(1).map((cols) => {
      const obj = {};
      headers.forEach((h, idx) => {
        obj[h] = cols[idx] !== undefined ? cols[idx] : '';
      });
      if (obj.valor !== undefined) {
        obj.valorNum = parseFloat(obj.valor);
      }
      return obj;
    });
  }

  async function loadCSVText(path, fallback) {
    try {
      const res = await fetch(path, { cache: 'no-store' });
      if (res.ok) {
        return await res.text();
      }
    } catch (_) {
      // Fallback for file:// protocol
    }
    return fallback || '';
  }

  function formatNumberPT(val, unit) {
    const n = typeof val === 'number' ? val : parseFloat(val);
    if (isNaN(n)) return val;
    if (unit === '%') {
      return n.toLocaleString('pt-PT', { minimumFractionDigits: 1, maximumFractionDigits: 2 }) + '%';
    }
    return n.toLocaleString('pt-PT');
  }

  function formatCompactPT(n) {
    if (n >= 1e6) {
      return (n / 1e6).toLocaleString('pt-PT', { minimumFractionDigits: 1, maximumFractionDigits: 2 }) + 'M';
    }
    if (n >= 1e3) {
      return (n / 1e3).toLocaleString('pt-PT', { minimumFractionDigits: 0, maximumFractionDigits: 1 }) + ' mil';
    }
    return n.toLocaleString('pt-PT');
  }

  function getThemeColors() {
    const isDark = document.documentElement.classList.contains('dark');
    return {
      isDark,
      text: isDark ? '#e2e8f0' : '#0f172a',
      muted: isDark ? '#94a3b8' : '#475569',
      grid: isDark ? 'rgba(148, 163, 184, 0.14)' : 'rgba(15, 23, 42, 0.08)',
      teal: isDark ? '#2dd4bf' : '#0f766e',
      blue: isDark ? '#60a5fa' : '#2563eb',
      purple: isDark ? '#a78bfa' : '#7c3aed',
      amber: isDark ? '#fbbf24' : '#d97706',
      emerald: isDark ? '#34d399' : '#059669',
      rose: isDark ? '#fb7185' : '#e11d48',
      slate: isDark ? '#94a3b8' : '#64748b'
    };
  }

  // Render Top KPI Strip strictly from datasetRows
  function renderKPIs() {
    const findRow = (id) => datasetRows.find((r) => String(r.id_registo) === String(id));
    const rDig = findRow(1);
    const rDigVol = findRow(9);
    const rTv = findRow(2);
    const rTvVol = findRow(10);
    const rRadioNews = findRow(18);
    const rInternet = findRow(30);
    const rInternetPct = findRow(31);
    const rPhoneHome = findRow(23);

    const kpis = [
      {
        label: 'Media Digitais (7 dias · 15+)',
        value: rDig ? formatNumberPT(rDig.valorNum, '%') : '—',
        sub: rDigVol ? formatCompactPT(rDigVol.valorNum) + ' adultos' : '',
        meta: 'CS Research 2026 · Universo 18,6M (15+)',
        accent: 'var(--primary)'
      },
      {
        label: 'Televisão (7 dias · 15+)',
        value: rTv ? formatNumberPT(rTv.valorNum, '%') : '—',
        sub: rTvVol ? formatCompactPT(rTvVol.valorNum) + ' adultos' : '',
        meta: 'CS Research 2026 · Amostra n = 2.964',
        accent: 'var(--blue)'
      },
      {
        label: 'Notícias Regulares via Rádio',
        value: rRadioNews ? formatNumberPT(rRadioNews.valorNum, '%') : '—',
        sub: '1.º meio informativo',
        meta: 'Afrobarometer Round 9 · Nacional (18+)',
        accent: 'var(--emerald)'
      },
      {
        label: 'Utilizadores de Internet',
        value: rInternet ? formatCompactPT(rInternet.valorNum) : '—',
        sub: rInternetPct ? formatNumberPT(rInternetPct.valorNum, '%') + ' pop. total' : '',
        meta: 'DataReportal 2026 · Pop. total 35,9M',
        accent: 'var(--purple)'
      },
      {
        label: 'Lares com Telemóvel',
        value: rPhoneHome ? formatNumberPT(rPhoneHome.valorNum, '%') : '—',
        sub: 'Agregados familiares',
        meta: 'INE · Inquérito Orçamento Familiar (IOF 2022)',
        accent: 'var(--accent)'
      }
    ];

    const container = document.getElementById('kpiGrid');
    container.innerHTML = kpis
      .map(
        (k) => `
      <div class="kpi-card" style="--kpi-accent: ${k.accent}">
        <div class="kpi-label">${k.label}</div>
        <div class="kpi-value-row">
          <span class="kpi-value">${k.value}</span>
          <span class="kpi-sub">${k.sub}</span>
        </div>
        <div class="kpi-meta">${k.meta}</div>
      </div>
    `
      )
      .join('');
  }

  function renderBehavioralSegments() {
    const rHybrid = datasetRows.find((r) => String(r.id_registo) === '7');
    const rSocialOnly = datasetRows.find((r) => String(r.id_registo) === '8');
    const el = document.getElementById('csSegments');
    if (!el || !rHybrid || !rSocialOnly) return;

    el.innerHTML = `
      <div class="segment-box">
        <div class="val">${formatNumberPT(rHybrid.valorNum, '%')}</div>
        <div class="lbl">${rHybrid.canal_ou_meio}</div>
        <div class="desc">${rHybrid.definicao}</div>
      </div>
      <div class="segment-box">
        <div class="val">${formatNumberPT(rSocialOnly.valorNum, '%')}</div>
        <div class="lbl">${rSocialOnly.canal_ou_meio}</div>
        <div class="desc">${rSocialOnly.definicao}</div>
      </div>
    `;
  }

  function renderDigitalFunnel() {
    const rSim = datasetRows.find((r) => String(r.id_registo) === '28');
    const rSimPct = datasetRows.find((r) => String(r.id_registo) === '29');
    const rCsSocial = datasetRows.find((r) => String(r.id_registo) === '11');
    const rCsSocialPct = datasetRows.find((r) => String(r.id_registo) === '3');
    const rNet = datasetRows.find((r) => String(r.id_registo) === '30');
    const rNetPct = datasetRows.find((r) => String(r.id_registo) === '31');
    const rSocId = datasetRows.find((r) => String(r.id_registo) === '32');

    const el = document.getElementById('digitalFunnel');
    if (!el) return;

    const items = [
      {
        title: 'Conexões Móveis Celulares Ativas (Cartões SIM)',
        val: rSim ? `${formatCompactPT(rSim.valorNum)} (${formatNumberPT(rSimPct.valorNum, '%')} de 35,9M hab.)` : '',
        pctBar: rSimPct ? rSimPct.valorNum : 53.1,
        color: 'var(--primary)',
        caption: 'DataReportal 2026 / GSMA Intelligence · Inclui múltiplos SIM por pessoa e telemóveis básicos.'
      },
      {
        title: 'Utilizadores Semanais de Redes/Mensageria (Adultos 15+)',
        val: rCsSocial ? `${formatCompactPT(rCsSocial.valorNum)} (${formatNumberPT(rCsSocialPct.valorNum, '%')} de 18,6M adultos 15+)` : '',
        pctBar: rCsSocialPct ? rCsSocialPct.valorNum : 66.0,
        color: 'var(--blue)',
        caption: 'CS Research Media Compass 2026 · Captura o uso real de WhatsApp, Facebook e TikTok via pacotes sociais (zero-rating).'
      },
      {
        title: 'Utilizadores Individuais de Internet Geral (Pop. Total)',
        val: rNet ? `${formatCompactPT(rNet.valorNum)} (${formatNumberPT(rNetPct.valorNum, '%')} de 35,9M hab.)` : '',
        pctBar: rNetPct ? rNetPct.valorNum : 19.8,
        color: 'var(--purple)',
        caption: 'DataReportal 2026 / ITU · Acesso aberto à Internet sobre toda a população (incluindo crianças 0–14 anos).'
      },
      {
        title: 'Identidades Auditáveis por Anúncios em Redes Sociais',
        val: rSocId ? `${formatCompactPT(rSocId.valorNum)} (11,4% de 35,9M hab.)` : '',
        pctBar: 11.4,
        color: 'var(--accent)',
        caption: 'DataReportal 2026 / Kepios · Contas alcançáveis em plataformas de anúncios (exclui uso exclusivo de WhatsApp).'
      }
    ];

    el.innerHTML = items
      .map(
        (it) => `
      <div class="funnel-item">
        <div class="funnel-top">
          <span>${it.title}</span>
          <span style="color: ${it.color}">${it.val}</span>
        </div>
        <div class="funnel-bar-bg">
          <div class="funnel-bar-fill" style="width: ${Math.min(it.pctBar, 100)}%; background: ${it.color}"></div>
        </div>
        <div class="funnel-caption">${it.caption}</div>
      </div>
    `
      )
      .join('');
  }

  function destroyCharts() {
    Object.values(charts).forEach((c) => {
      if (c) c.destroy();
    });
    charts = {};
  }

  function renderAllCharts() {
    destroyCharts();
    const c = getThemeColors();
    Chart.defaults.color = c.muted;
    Chart.defaults.font.family = "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";

    // 1. CS Research: Penetração Semanal vs Atenção Publicitária
    renderCsMainChart(c);

    // 2. CS Research: Volume Semanal em Pessoas (15+)
    const csVolRows = datasetRows
      .filter((r) => r.fonte.startsWith('CS Research') && r.dimensao_analise === 'Volume de Audiência (Pessoas)')
      .sort((a, b) => b.valorNum - a.valorNum);

    const ctxVol = document.getElementById('chartCsVolume');
    if (ctxVol) {
      charts.csVol = new Chart(ctxVol, {
        type: 'bar',
        data: {
          labels: csVolRows.map((r) => r.canal_ou_meio.replace(' (Meio Agregado)', '')),
          datasets: [
            {
              label: 'Pessoas alcançadas (7 dias · 15+)',
              data: csVolRows.map((r) => r.valorNum),
              backgroundColor: [c.teal, c.blue, c.purple, c.emerald],
              borderRadius: 7,
              maxBarThickness: 44
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: {
              callbacks: {
                label: (ctx) => ` ${ctx.raw.toLocaleString('pt-PT')} pessoas (Universo 15+: 18,6M)`
              }
            }
          },
          scales: {
            x: { grid: { display: false }, ticks: { color: c.text } },
            y: {
              grid: { color: c.grid },
              ticks: {
                callback: (v) => (v / 1e6).toLocaleString('pt-PT') + 'M'
              }
            }
          }
        }
      });
    }

    // 3. Afrobarometer Round 9: Consumo Regular de Notícias
    const afroRows = datasetRows
      .filter((r) => r.fonte.startsWith('Afrobarometer'))
      .sort((a, b) => b.valorNum - a.valorNum);

    const ctxAfro = document.getElementById('chartAfroNews');
    if (ctxAfro) {
      charts.afro = new Chart(ctxAfro, {
        type: 'bar',
        data: {
          labels: afroRows.map((r) => r.canal_ou_meio.replace(' (Meio Agregado)', '')),
          datasets: [
            {
              label: 'Consumo regular de notícias (%)',
              data: afroRows.map((r) => r.valorNum),
              backgroundColor: [c.emerald, c.blue, c.purple, c.teal, c.amber],
              borderRadius: 6,
              maxBarThickness: 32
            }
          ]
        },
        options: {
          indexAxis: 'y',
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: {
              callbacks: {
                label: (ctx) => ` ${ctx.raw.toLocaleString('pt-PT')}% dos inquiridos adultos (todos os dias ou algumas vezes/semana)`
              }
            }
          },
          scales: {
            x: { max: 65, grid: { color: c.grid }, ticks: { callback: (v) => v + '%' } },
            y: { grid: { display: false }, ticks: { color: c.text, font: { weight: '600' } } }
          }
        }
      });
    }

    // 4. INE IOF 2022: Posse Domiciliar de TIC
    const ineRows = datasetRows
      .filter((r) => r.fonte.startsWith('INE'))
      .sort((a, b) => b.valorNum - a.valorNum);

    const ctxIne = document.getElementById('chartIneIof');
    if (ctxIne) {
      charts.ine = new Chart(ctxIne, {
        type: 'bar',
        data: {
          labels: ineRows.map((r) => r.canal_ou_meio.replace(' no Agregado Familiar', '').replace(' no Agregado', '')),
          datasets: [
            {
              label: 'Agregados familiares com posse (%)',
              data: ineRows.map((r) => r.valorNum),
              backgroundColor: [c.amber, c.blue, c.slate, c.emerald, c.teal],
              borderRadius: 6,
              maxBarThickness: 32
            }
          ]
        },
        options: {
          indexAxis: 'y',
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: {
              callbacks: {
                label: (ctx) => ` ${ctx.raw.toLocaleString('pt-PT')}% dos agregados familiares (IOF 2022)`
              }
            }
          },
          scales: {
            x: { max: 65, grid: { color: c.grid }, ticks: { callback: (v) => v + '%' } },
            y: { grid: { display: false }, ticks: { color: c.text, font: { weight: '600' } } }
          }
        }
      });
    }

    // 5. DataReportal 2026: Plataformas Específicas
    const platRows = datasetRows
      .filter(
        (r) =>
          r.fonte.startsWith('DataReportal') &&
          r.nivel_agregacao === 'Plataforma Específica'
      )
      .sort((a, b) => b.valorNum - a.valorNum);

    const ctxPlat = document.getElementById('chartDigitalPlatforms');
    if (ctxPlat) {
      charts.plat = new Chart(ctxPlat, {
        type: 'bar',
        data: {
          labels: platRows.map((r) =>
            r.canal_ou_meio === 'TikTok'
              ? 'TikTok (18+)'
              : r.canal_ou_meio === 'LinkedIn'
              ? 'LinkedIn (Membros)'
              : r.canal_ou_meio
          ),
          datasets: [
            {
              label: 'Contas / Membros reportados',
              data: platRows.map((r) => r.valorNum),
              backgroundColor: [c.blue, c.rose, c.teal, c.purple, c.emerald, c.slate],
              borderRadius: 6,
              maxBarThickness: 34
            }
          ]
        },
        options: {
          indexAxis: 'y',
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: {
              callbacks: {
                label: (ctx) => {
                  const r = platRows[ctx.dataIndex];
                  return ` ${r.valorNum.toLocaleString('pt-PT')} ${r.unidade} (${r.indicador})`;
                }
              }
            }
          },
          scales: {
            x: {
              grid: { color: c.grid },
              ticks: {
                callback: (v) => (v >= 1e6 ? (v / 1e6).toLocaleString('pt-PT') + 'M' : v / 1e3 + 'k')
              }
            },
            y: { grid: { display: false }, ticks: { color: c.text, font: { weight: '600' } } }
          }
        }
      });
    }

    // 6. StatCounter 2026: Quota de Tráfego Web Social & Vídeo
    const scRows = datasetRows
      .filter((r) => r.fonte.startsWith('StatCounter'))
      .sort((a, b) => b.valorNum - a.valorNum);

    const ctxSc = document.getElementById('chartWebTraffic');
    if (ctxSc) {
      charts.sc = new Chart(ctxSc, {
        type: 'bar',
        data: {
          labels: scRows.map((r) => r.canal_ou_meio),
          datasets: [
            {
              label: 'Quota de tráfego web social (%)',
              data: scRows.map((r) => r.valorNum),
              backgroundColor: [c.blue, c.rose, c.amber],
              borderRadius: 7,
              maxBarThickness: 48
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: {
              callbacks: {
                label: (ctx) => ` ${ctx.raw.toLocaleString('pt-PT')}% das referências web sociais em Moçambique`
              }
            }
          },
          scales: {
            x: { grid: { display: false }, ticks: { color: c.text, font: { weight: '600' } } },
            y: { max: 85, grid: { color: c.grid }, ticks: { callback: (v) => v + '%' } }
          }
        }
      });
    }

    // 7. TV Share: Kantar-GeoPoll + Ipsos
    const geoRows = datasetRows
      .filter((r) => r.fonte.startsWith('Kantar-GeoPoll'))
      .sort((a, b) => b.valorNum - a.valorNum);

    const ctxTv = document.getElementById('chartTvShare');
    if (ctxTv) {
      charts.tv = new Chart(ctxTv, {
        type: 'bar',
        data: {
          labels: geoRows.map((r) => r.canal_ou_meio),
          datasets: [
            {
              label: 'Share médio nacional auditado (%) · Kantar-GeoPoll',
              data: geoRows.map((r) => r.valorNum),
              backgroundColor: [c.blue, c.teal, c.emerald],
              borderRadius: 7,
              maxBarThickness: 52
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: {
              callbacks: {
                label: (ctx) => ` ${ctx.raw.toLocaleString('pt-PT')}% de share médio trimestral (Kantar-GeoPoll)`
              }
            }
          },
          scales: {
            x: { grid: { display: false }, ticks: { color: c.text, font: { weight: '600' } } },
            y: { max: 45, grid: { color: c.grid }, ticks: { callback: (v) => v + '%' } }
          }
        }
      });
    }
  }

  function renderCsMainChart(c) {
    if (charts.csMain) charts.csMain.destroy();
    const ctx = document.getElementById('chartCsMain');
    if (!ctx) return;

    const isPen = csChartMode === 'penetracao';
    const rows = datasetRows
      .filter(
        (r) =>
          r.fonte.startsWith('CS Research') &&
          r.dimensao_analise === (isPen ? 'Penetração / Alcance (%)' : 'Atenção Publicitária (%)')
      )
      .sort((a, b) => b.valorNum - a.valorNum);

    charts.csMain = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: rows.map((r) => r.canal_ou_meio.replace(' (Meio Agregado)', '')),
        datasets: [
          {
            label: isPen ? 'Penetração Semanal 7 dias (%)' : 'Taxa de Atenção à Publicidade (%)',
            data: rows.map((r) => r.valorNum),
            backgroundColor: isPen
              ? [c.teal, c.blue, c.purple, c.emerald, c.amber, c.slate]
              : [c.amber, c.rose, c.purple, c.emerald, c.blue],
            borderRadius: 6,
            maxBarThickness: 32
          }
        ]
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (t) => {
                const r = rows[t.dataIndex];
                return ` ${r.valorNum.toLocaleString('pt-PT')}% — ${r.definicao}`;
              }
            }
          }
        },
        scales: {
          x: { max: 100, grid: { color: c.grid }, ticks: { callback: (v) => v + '%' } },
          y: { grid: { display: false }, ticks: { color: c.text, font: { weight: '600' } } }
        }
      }
    });
  }

  // Render Catalog Cards
  function renderCatalog() {
    const q = (document.getElementById('catSearch')?.value || '').toLowerCase().trim();
    const cat = document.getElementById('catMacro')?.value || 'ALL';
    const tier = document.getElementById('catTier')?.value || 'ALL';

    const filtered = catalogoRows.filter((r) => {
      if (cat !== 'ALL' && r.macro_categoria !== cat) return false;
      if (tier !== 'ALL' && r.nivel_alcance_realista !== tier) return false;
      if (q) {
        const hay = `${r.canal_ou_plataforma} ${r.grupo_operador} ${r.perfil_consumo_mocambique} ${r.metrica_oficial_verificada}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const countEl = document.getElementById('catCount');
    if (countEl) countEl.textContent = `${filtered.length} de ${catalogoRows.length} canais`;

    const badgeClass = (mc) => {
      if (mc === 'Rádio') return 'badge-radio';
      if (mc === 'Televisão') return 'badge-tv';
      if (mc === 'Digital e Internet') return 'badge-digital';
      return 'badge-imprensa';
    };

    const grid = document.getElementById('catalogGrid');
    if (!grid) return;

    grid.innerHTML = filtered
      .map(
        (r) => `
      <article class="channel-card">
        <div class="channel-head">
          <div>
            <h4 class="channel-name">${r.canal_ou_plataforma}</h4>
            <div class="channel-group">${r.grupo_operador} &middot; ${r.tipo_propriedade}</div>
          </div>
          <span class="badge ${badgeClass(r.macro_categoria)}">${r.macro_categoria}</span>
        </div>
        <div class="channel-metric-box">
          <strong>Evidência (${r.tem_metrica_publica_direta}):</strong> ${r.metrica_oficial_verificada}
        </div>
        <p class="channel-desc">${r.perfil_consumo_mocambique}</p>
        <div class="channel-footer">
          <span><strong>Âmbito:</strong> ${r.cobertura_geografica}</span>
          <span><strong>Escala:</strong> ${r.nivel_alcance_realista}</span>
        </div>
      </article>
    `
      )
      .join('');
  }

  // Render Dataset Explorer Table
  function getFilteredDataset() {
    const q = (document.getElementById('dsSearch')?.value || '').toLowerCase().trim();
    const fonte = document.getElementById('dsFonte')?.value || 'ALL';
    const dim = document.getElementById('dsDimensao')?.value || 'ALL';
    const macro = document.getElementById('dsMacro')?.value || 'ALL';

    return datasetRows.filter((r) => {
      if (fonte !== 'ALL' && r.fonte !== fonte) return false;
      if (dim !== 'ALL' && r.dimensao_analise !== dim) return false;
      if (macro !== 'ALL' && r.macro_categoria !== macro) return false;
      if (q) {
        const hay = `${r.canal_ou_meio} ${r.indicador} ${r.fonte} ${r.definicao} ${r.nota_metodologica}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function renderDatasetTable() {
    const rows = getFilteredDataset();
    const countEl = document.getElementById('dsCount');
    if (countEl) countEl.textContent = `${rows.length} de ${datasetRows.length} registos verificados`;

    const tbody = document.getElementById('datasetTbody');
    if (!tbody) return;

    tbody.innerHTML = rows
      .map(
        (r) => `
      <tr>
        <td class="num-cell">${r.id_registo}</td>
        <td>
          <div style="font-weight: 700;">${r.canal_ou_meio}</div>
          <div style="font-size: 0.72rem; color: var(--text-muted);">${r.macro_categoria} &middot; ${r.nivel_agregacao}</div>
        </td>
        <td>
          <div>${r.indicador}</div>
          <div style="font-size: 0.71rem; color: var(--primary); font-weight: 600;">${r.dimensao_analise}</div>
        </td>
        <td class="num-cell">${formatNumberPT(r.valorNum, r.unidade)} <span style="font-weight: 400; color: var(--text-muted);">${r.unidade === '%' ? '' : r.unidade}</span></td>
        <td>
          <div style="font-weight: 600;">${r.fonte}</div>
          <div style="font-size: 0.72rem; color: var(--text-muted);">Dados: ${r.ano_dados} (Relatório ${r.ano_relatorio})</div>
        </td>
        <td style="max-width: 240px; font-size: 0.75rem; color: var(--text-muted);">${r.populacao_referencia}</td>
        <td style="max-width: 280px; font-size: 0.75rem; color: var(--text-muted);">${r.nota_metodologica}</td>
      </tr>
    `
      )
      .join('');
  }

  function populateDatasetFilters() {
    const unique = (arr) => [...new Set(arr)];
    const fillSelect = (id, values, allLabel) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.innerHTML =
        `<option value="ALL">${allLabel}</option>` +
        values.map((v) => `<option value="${v}">${v}</option>`).join('');
    };

    fillSelect('dsFonte', unique(datasetRows.map((r) => r.fonte)), 'Todas as Fontes (6)');
    fillSelect('dsDimensao', unique(datasetRows.map((r) => r.dimensao_analise)), 'Todas as Dimensões (7)');
    fillSelect('dsMacro', unique(datasetRows.map((r) => r.macro_categoria)), 'Todas as Categorias');

    fillSelect('catMacro', unique(catalogoRows.map((r) => r.macro_categoria)), 'Todos os Meios');
    fillSelect('catTier', unique(catalogoRows.map((r) => r.nivel_alcance_realista)).sort(), 'Todos os Níveis de Alcance');
  }

  function downloadBlobCSV(filename, rows) {
    if (!rows.length) return;
    const headers = Object.keys(rows[0]).filter((k) => k !== 'valorNum');
    const escapeField = (val) => {
      const s = String(val ?? '');
      if (s.includes(',') || s.includes('"') || s.includes('\n')) {
        return '"' + s.replace(/"/g, '""') + '"';
      }
      return s;
    };
    const csv =
      headers.join(',') +
      '\n' +
      rows.map((r) => headers.map((h) => escapeField(r[h])).join(',')).join('\n');

    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function bindEvents() {
    // Tabs
    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.getAttribute('data-tab');
        document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
        document.querySelectorAll('.tab-panel').forEach((p) => p.classList.remove('active'));
        btn.classList.add('active');
        document.getElementById(target)?.classList.add('active');
      });
    });

    // CS Research metric switcher
    document.querySelectorAll('[data-cs-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        csChartMode = btn.getAttribute('data-cs-mode');
        document.querySelectorAll('[data-cs-mode]').forEach((b) => b.classList.remove('btn-primary'));
        btn.classList.add('btn-primary');
        renderCsMainChart(getThemeColors());
      });
    });

    // Theme Toggle
    document.getElementById('themeToggle')?.addEventListener('click', () => {
      document.documentElement.classList.toggle('dark');
      const isDark = document.documentElement.classList.contains('dark');
      localStorage.setItem('mozMediaTheme', isDark ? 'dark' : 'light');
      document.getElementById('themeLabel').textContent = isDark ? 'Modo Claro' : 'Modo Escuro';
      renderAllCharts();
    });

    // Filters
    ['catSearch', 'catMacro', 'catTier'].forEach((id) => {
      document.getElementById(id)?.addEventListener('input', renderCatalog);
    });
    ['dsSearch', 'dsFonte', 'dsDimensao', 'dsMacro'].forEach((id) => {
      document.getElementById(id)?.addEventListener('input', renderDatasetTable);
    });

    // CSV Downloads
    document.getElementById('btnDownloadDataset')?.addEventListener('click', () => {
      downloadBlobCSV('dataset_meios_comunicacao_mocambique_limpo.csv', datasetRows);
    });
    document.getElementById('btnDownloadFiltered')?.addEventListener('click', () => {
      downloadBlobCSV('mocambique_media_filtrado.csv', getFilteredDataset());
    });
    document.getElementById('btnDownloadCatalog')?.addEventListener('click', () => {
      downloadBlobCSV('catalogo_canais_mocambique_classificacao.csv', catalogoRows);
    });
  }

  async function init() {
    const savedTheme = localStorage.getItem('mozMediaTheme');
    if (savedTheme === 'dark') {
      document.documentElement.classList.add('dark');
      const lbl = document.getElementById('themeLabel');
      if (lbl) lbl.textContent = 'Modo Claro';
    }

    const [rawDataset, rawCatalogo] = await Promise.all([
      loadCSVText('./dataset_meios_comunicacao_mocambique_limpo.csv', window.EMBEDDED_DATASET_CSV),
      loadCSVText('./catalogo_canais_mocambique_classificacao.csv', window.EMBEDDED_CATALOGO_CSV)
    ]);

    datasetRows = parseCSV(rawDataset);
    catalogoRows = parseCSV(rawCatalogo);

    populateDatasetFilters();
    renderKPIs();
    renderBehavioralSegments();
    renderDigitalFunnel();
    renderAllCharts();
    renderCatalog();
    renderDatasetTable();
    bindEvents();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
