(function () {
  'use strict';

  let datasetRows = [];
  let catalogoRows = [];
  let charts = {};
  let csChartMode = 'penetracao';
  let currentView = 'inicio';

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
      if (res.ok) return await res.text();
    } catch (_) {}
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
      text: isDark ? '#f1f5f9' : '#0b1721',
      muted: isDark ? '#94a3b8' : '#475569',
      grid: isDark ? 'rgba(148, 163, 184, 0.14)' : 'rgba(11, 23, 33, 0.08)',
      brand: isDark ? '#2dd4bf' : '#0d7a6f',
      blue: isDark ? '#60a5fa' : '#1d4ed8',
      purple: isDark ? '#c4b5fd' : '#6d28d9',
      gold: isDark ? '#fbbf24' : '#d97706',
      emerald: isDark ? '#34d399' : '#059669',
      coral: isDark ? '#fb7185' : '#e11d48',
      slate: isDark ? '#94a3b8' : '#64748b'
    };
  }

  async function loadAllData() {
    const txtDesktop = document.getElementById('dataSourceText');
    const txtMobile = document.getElementById('dataSourceTextMobile');

    if (window.location.protocol.startsWith('http')) {
      try {
        const [resM, resC] = await Promise.all([
          fetch('./api/metricas', { cache: 'no-store' }),
          fetch('./api/canais', { cache: 'no-store' })
        ]);
        if (resM.ok && resC.ok) {
          const jsonM = await resM.json();
          const jsonC = await resC.json();
          if (Array.isArray(jsonM.data) && jsonM.data.length > 0) {
            datasetRows = jsonM.data.map((r) => ({ ...r, valorNum: Number(r.valor) }));
            catalogoRows = jsonC.data;
            const label = `MongoDB Atlas (${jsonM.database})`;
            if (txtDesktop) txtDesktop.textContent = label;
            if (txtMobile) txtMobile.textContent = label;
            return;
          }
        }
      } catch (_) {}
    }

    const [rawDataset, rawCatalogo] = await Promise.all([
      loadCSVText('./dataset_meios_comunicacao_mocambique_limpo.csv', window.EMBEDDED_DATASET_CSV),
      loadCSVText('./catalogo_canais_mocambique_classificacao.csv', window.EMBEDDED_CATALOGO_CSV)
    ]);
    datasetRows = parseCSV(rawDataset);
    catalogoRows = parseCSV(rawCatalogo);
    if (txtDesktop) txtDesktop.textContent = 'Base CSV Auditada';
    if (txtMobile) txtMobile.textContent = 'Base CSV Auditada';
  }

  // Render Landing Page Live Pulse Showcase Card strictly from datasetRows
  function renderHeroPulse() {
    const findRow = (id) => datasetRows.find((r) => String(r.id_registo) === String(id));
    const items = [
      { row: findRow(1), sub: '13,5M adultos (15+) · CS Research 2026', color: 'var(--brand)' },
      { row: findRow(2), sub: '13,1M adultos (15+) · CS Research 2026', color: 'var(--blue)' },
      { row: findRow(3), sub: '12,3M adultos (15+) · Pacotes Sociais / Apps', color: 'var(--purple)' },
      { row: findRow(23), sub: 'Posse nos agregados familiares · INE IOF 2022', color: 'var(--gold)' },
      { row: findRow(18), sub: '1.º meio nacional de notícias · Afrobarometer', color: 'var(--emerald)' }
    ];

    const container = document.getElementById('heroPulseList');
    if (!container) return;

    container.innerHTML = items
      .filter((it) => it.row)
      .map(
        (it) => `
      <div class="pulse-row">
        <div class="pulse-row-top">
          <span>${it.row.canal_ou_meio.replace(' (Meio Agregado)', '')}</span>
          <span class="font-mono" style="color: ${it.color}">${formatNumberPT(it.row.valorNum, '%')}</span>
        </div>
        <div class="pulse-row-meta">
          <span>${it.sub}</span>
          <span>${it.row.indicador}</span>
        </div>
        <div class="mini-progress">
          <div class="mini-progress-fill" style="width: ${Math.min(it.row.valorNum, 100)}%; background: ${it.color}"></div>
        </div>
      </div>
    `
      )
      .join('');
  }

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
        label: 'Media Digitais (7d · 15+)',
        icon: '#i-smartphone',
        value: rDig ? formatNumberPT(rDig.valorNum, '%') : '—',
        sub: rDigVol ? formatCompactPT(rDigVol.valorNum) + ' adultos' : '',
        meta: 'CS Research 2026 · Universo 18,6M',
        accent: 'var(--brand)'
      },
      {
        label: 'Televisão (7d · 15+)',
        icon: '#i-tv',
        value: rTv ? formatNumberPT(rTv.valorNum, '%') : '—',
        sub: rTvVol ? formatCompactPT(rTvVol.valorNum) + ' adultos' : '',
        meta: 'CS Research 2026 · Amostra 2.964',
        accent: 'var(--blue)'
      },
      {
        label: 'Notícias via Rádio',
        icon: '#i-radio',
        value: rRadioNews ? formatNumberPT(rRadioNews.valorNum, '%') : '—',
        sub: 'Líder nacional',
        meta: 'Afrobarometer R9 · Urbano + Rural',
        accent: 'var(--emerald)'
      },
      {
        label: 'Internet (Pop. Total)',
        icon: '#i-globe',
        value: rInternet ? formatCompactPT(rInternet.valorNum) : '—',
        sub: rInternetPct ? formatNumberPT(rInternetPct.valorNum, '%') : '',
        meta: 'DataReportal 2026 · 35,9M hab.',
        accent: 'var(--purple)'
      },
      {
        label: 'Lares com Telemóvel',
        icon: '#i-home',
        value: rPhoneHome ? formatNumberPT(rPhoneHome.valorNum, '%') : '—',
        sub: 'Agregados',
        meta: 'INE Moçambique · IOF 2022',
        accent: 'var(--gold)'
      }
    ];

    const container = document.getElementById('kpiGrid');
    if (!container) return;

    container.innerHTML = kpis
      .map(
        (k) => `
      <div class="kpi-card" style="--kpi-accent: ${k.accent}">
        <div class="kpi-top">
          <span class="kpi-label">${k.label}</span>
          <svg class="icon icon-sm" style="color: ${k.accent}"><use href="${k.icon}"/></svg>
        </div>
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
    const findRow = (id) => datasetRows.find((r) => String(r.id_registo) === String(id));
    const rSim = findRow(28);
    const rSimPct = findRow(29);
    const rCsSocial = findRow(11);
    const rCsSocialPct = findRow(3);
    const rNet = findRow(30);
    const rNetPct = findRow(31);
    const rSocId = findRow(32);

    const el = document.getElementById('digitalFunnel');
    if (!el) return;

    const items = [
      {
        title: 'Conexões Móveis Celulares Ativas (SIM)',
        val: rSim ? `${formatCompactPT(rSim.valorNum)} (${formatNumberPT(rSimPct.valorNum, '%')} pop.)` : '',
        pctBar: rSimPct ? rSimPct.valorNum : 53.1,
        color: 'var(--brand)',
        caption: 'DataReportal 2026 / GSMA · Inclui múltiplos cartões SIM por pessoa.'
      },
      {
        title: 'Redes & Mensageria em 7 Dias (Adultos 15+)',
        val: rCsSocial ? `${formatCompactPT(rCsSocial.valorNum)} (${formatNumberPT(rCsSocialPct.valorNum, '%')} de 18,6M)` : '',
        pctBar: rCsSocialPct ? rCsSocialPct.valorNum : 66.0,
        color: 'var(--blue)',
        caption: 'CS Research 2026 · Captura WhatsApp, Facebook e TikTok via pacotes sociais (zero-rating).'
      },
      {
        title: 'Utilizadores Individuais de Internet (Pop. Total)',
        val: rNet ? `${formatCompactPT(rNet.valorNum)} (${formatNumberPT(rNetPct.valorNum, '%')} de 35,9M)` : '',
        pctBar: rNetPct ? rNetPct.valorNum : 19.8,
        color: 'var(--purple)',
        caption: 'DataReportal 2026 / ITU · Acesso geral à Internet em todas as faixas etárias.'
      },
      {
        title: 'Identidades Auditáveis por Anúncios em Redes Sociais',
        val: rSocId ? `${formatCompactPT(rSocId.valorNum)} (11,4% de 35,9M)` : '',
        pctBar: 11.4,
        color: 'var(--gold)',
        caption: 'DataReportal 2026 / Kepios · Contas ativas em ferramentas publicitárias.'
      }
    ];

    el.innerHTML = items
      .map(
        (it) => `
      <div class="funnel-item">
        <div class="funnel-top">
          <span>${it.title}</span>
          <span class="font-mono" style="color: ${it.color}">${it.val}</span>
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
    Object.values(charts).forEach((ch) => {
      if (ch) ch.destroy();
    });
    charts = {};
  }

  function renderAllCharts() {
    destroyCharts();
    const c = getThemeColors();
    Chart.defaults.color = c.muted;
    Chart.defaults.font.family = "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";

    renderCsMainChart(c);

    // CS Volume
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
              backgroundColor: [c.brand, c.blue, c.purple, c.emerald],
              borderRadius: 7,
              maxBarThickness: 42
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
            x: { grid: { display: false }, ticks: { color: c.text, font: { weight: '600' } } },
            y: {
              grid: { color: c.grid },
              ticks: { callback: (v) => (v / 1e6).toLocaleString('pt-PT') + 'M' }
            }
          }
        }
      });
    }

    // Afrobarometer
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
              data: afroRows.map((r) => r.valorNum),
              backgroundColor: [c.emerald, c.blue, c.purple, c.brand, c.gold],
              borderRadius: 6,
              maxBarThickness: 30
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
                label: (ctx) => ` ${ctx.raw.toLocaleString('pt-PT')}% dos adultos inquiridos`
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

    // INE IOF 2022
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
              data: ineRows.map((r) => r.valorNum),
              backgroundColor: [c.gold, c.blue, c.slate, c.emerald, c.brand],
              borderRadius: 6,
              maxBarThickness: 30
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
                label: (ctx) => ` ${ctx.raw.toLocaleString('pt-PT')}% dos agregados familiares`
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

    // DataReportal Platforms
    const platRows = datasetRows
      .filter((r) => r.fonte.startsWith('DataReportal') && r.nivel_agregacao === 'Plataforma Específica')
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
              data: platRows.map((r) => r.valorNum),
              backgroundColor: [c.blue, c.coral, c.brand, c.purple, c.emerald, c.slate],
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

    // StatCounter Web Traffic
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
              data: scRows.map((r) => r.valorNum),
              backgroundColor: [c.blue, c.coral, c.gold],
              borderRadius: 7,
              maxBarThickness: 46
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
                label: (ctx) => ` ${ctx.raw.toLocaleString('pt-PT')}% do tráfego web social`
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

    // TV Share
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
              data: geoRows.map((r) => r.valorNum),
              backgroundColor: [c.blue, c.brand, c.emerald],
              borderRadius: 7,
              maxBarThickness: 50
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
            data: rows.map((r) => r.valorNum),
            backgroundColor: isPen
              ? [c.brand, c.blue, c.purple, c.emerald, c.gold, c.slate]
              : [c.gold, c.coral, c.purple, c.emerald, c.blue],
            borderRadius: 6,
            maxBarThickness: 30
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

  function getCategoryIcon(mc) {
    if (mc === 'Rádio') return '#i-radio';
    if (mc === 'Televisão') return '#i-tv';
    if (mc === 'Digital e Internet') return '#i-smartphone';
    return '#i-newspaper';
  }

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
          <span class="badge ${badgeClass(r.macro_categoria)}">
            <svg class="icon icon-sm"><use href="${getCategoryIcon(r.macro_categoria)}"/></svg>
            <span>${r.macro_categoria}</span>
          </span>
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
    if (countEl) countEl.textContent = `${rows.length} de ${datasetRows.length} registos`;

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
          <div style="font-size: 0.71rem; color: var(--brand); font-weight: 600;">${r.dimensao_analise}</div>
        </td>
        <td class="num-cell">${formatNumberPT(r.valorNum, r.unidade)} <span style="font-weight: 400; color: var(--text-muted);">${r.unidade === '%' ? '' : r.unidade}</span></td>
        <td>
          <div style="font-weight: 600;">${r.fonte}</div>
          <div style="font-size: 0.72rem; color: var(--text-muted);">Dados: ${r.ano_dados} (Relatório ${r.ano_relatorio})</div>
        </td>
        <td style="max-width: 230px; font-size: 0.75rem; color: var(--text-muted);">${r.populacao_referencia}</td>
        <td style="max-width: 270px; font-size: 0.75rem; color: var(--text-muted);">${r.nota_metodologica}</td>
      </tr>
    `
      )
      .join('');
  }

  function populateFilters() {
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

  function switchView(viewName, pushHash = true) {
    const valid = ['inicio', 'dashboard', 'catalogo', 'dados'];
    const target = valid.includes(viewName) ? viewName : 'inicio';
    currentView = target;

    document.querySelectorAll('.view-section').forEach((sec) => sec.classList.remove('active'));
    document.getElementById(`view-${target}`)?.classList.add('active');

    document.querySelectorAll('[data-nav]').forEach((btn) => {
      if (btn.classList.contains('nav-item')) {
        btn.classList.toggle('active', btn.getAttribute('data-nav') === target);
      }
    });

    // Close mobile menu if open
    closeMobileDrawer();

    if (target === 'dashboard') {
      requestAnimationFrame(() => renderAllCharts());
    }

    if (pushHash) {
      history.replaceState(null, '', `#${target}`);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function closeMobileDrawer() {
    const drawer = document.getElementById('mobileDrawer');
    const btn = document.getElementById('mobileMenuBtn');
    const useEl = document.querySelector('#mobileMenuIcon use');
    if (drawer && drawer.classList.contains('open')) {
      drawer.classList.remove('open');
      btn?.setAttribute('aria-expanded', 'false');
      if (useEl) useEl.setAttribute('href', '#i-menu');
    }
  }

  function updateThemeIcon() {
    const isDark = document.documentElement.classList.contains('dark');
    const useEl = document.querySelector('#themeIcon use');
    if (useEl) {
      useEl.setAttribute('href', isDark ? '#i-sun' : '#i-moon');
    }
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
    // View navigation
    document.querySelectorAll('[data-nav]').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.preventDefault();
        switchView(el.getAttribute('data-nav'));
      });
    });

    // Pillar cards jump to pre-filtered catalog
    document.querySelectorAll('[data-jump-cat]').forEach((card) => {
      card.addEventListener('click', () => {
        const cat = card.getAttribute('data-jump-cat');
        const sel = document.getElementById('catMacro');
        if (sel) sel.value = cat;
        renderCatalog();
        switchView('catalogo');
      });
    });

    // Dashboard sub-tabs
    document.querySelectorAll('[data-dash-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.getAttribute('data-dash-tab');
        document.querySelectorAll('[data-dash-tab]').forEach((b) => b.classList.remove('active'));
        document.querySelectorAll('.dash-panel').forEach((p) => p.classList.remove('active'));
        btn.classList.add('active');
        document.getElementById(target)?.classList.add('active');
        requestAnimationFrame(() => renderAllCharts());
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

    // Mobile Drawer Toggle
    document.getElementById('mobileMenuBtn')?.addEventListener('click', () => {
      const drawer = document.getElementById('mobileDrawer');
      const btn = document.getElementById('mobileMenuBtn');
      const useEl = document.querySelector('#mobileMenuIcon use');
      if (!drawer) return;
      const isOpen = drawer.classList.toggle('open');
      btn?.setAttribute('aria-expanded', String(isOpen));
      if (useEl) useEl.setAttribute('href', isOpen ? '#i-close' : '#i-menu');
    });

    // Theme Toggle
    document.getElementById('themeToggle')?.addEventListener('click', () => {
      document.documentElement.classList.toggle('dark');
      const isDark = document.documentElement.classList.contains('dark');
      localStorage.setItem('mozMediaTheme', isDark ? 'dark' : 'light');
      updateThemeIcon();
      if (currentView === 'dashboard') renderAllCharts();
    });

    // Filters
    ['catSearch', 'catMacro', 'catTier'].forEach((id) => {
      document.getElementById(id)?.addEventListener('input', renderCatalog);
    });
    ['dsSearch', 'dsFonte', 'dsDimensao', 'dsMacro'].forEach((id) => {
      document.getElementById(id)?.addEventListener('input', renderDatasetTable);
    });

    // Downloads
    ['btnDownloadTop', 'btnDownloadMobile'].forEach((id) => {
      document.getElementById(id)?.addEventListener('click', () => {
        downloadBlobCSV('dataset_meios_comunicacao_mocambique_limpo.csv', datasetRows);
      });
    });
    document.getElementById('btnDownloadFiltered')?.addEventListener('click', () => {
      downloadBlobCSV('mocambique_media_filtrado.csv', getFilteredDataset());
    });
    document.getElementById('btnDownloadCatalog')?.addEventListener('click', () => {
      downloadBlobCSV('catalogo_canais_mocambique_classificacao.csv', catalogoRows);
    });

    window.addEventListener('hashchange', () => {
      const hash = window.location.hash.replace('#', '');
      if (hash) switchView(hash, false);
    });
  }

  async function init() {
    const savedTheme = localStorage.getItem('mozMediaTheme');
    if (savedTheme === 'dark') {
      document.documentElement.classList.add('dark');
    }
    updateThemeIcon();

    await loadAllData();

    populateFilters();
    renderHeroPulse();
    renderKPIs();
    renderBehavioralSegments();
    renderDigitalFunnel();
    renderCatalog();
    renderDatasetTable();
    bindEvents();

    const initialHash = window.location.hash.replace('#', '');
    if (['inicio', 'dashboard', 'catalogo', 'dados'].includes(initialHash)) {
      switchView(initialHash, false);
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
