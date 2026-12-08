(function () {
  'use strict';

  let datasetRows = [];
  let catalogoRows = [];
  let charts = {};
  let csChartMode = 'penetracao';
  let currentView = 'inicio';
  let chatHistory = [];
  let dashChannelCat = 'ALL';
  let assistantMode = 'Auto';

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
            const label = `MongoDB (${jsonM.database})`;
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
    if (txtDesktop) txtDesktop.textContent = 'CSV Verificado';
    if (txtMobile) txtMobile.textContent = 'CSV Verificado';
  }

  function renderHeroPulse() {
    const findRow = (id) => datasetRows.find((r) => String(r.id_registo) === String(id));
    const items = [
      { row: findRow(1), sub: '13,5M adultos · CS Research', color: 'var(--brand)' },
      { row: findRow(2), sub: '13,1M adultos · CS Research', color: 'var(--blue)' },
      { row: findRow(3), sub: '12,3M adultos · CS Research', color: 'var(--purple)' },
      { row: findRow(23), sub: 'Agregados · INE IOF 2022', color: 'var(--gold)' },
      { row: findRow(18), sub: 'Notícias regulares · Afrobarometer', color: 'var(--emerald)' }
    ];

    const container = document.getElementById('heroPulseList');
    if (!container) return;

    container.innerHTML = items
      .filter((it) => it.row)
      .map(
        (it) => `
      <div class="pulse-row">
        <div class="pulse-row-top">
          <span>${it.row.canal_ou_meio.replace(' (Meio Agregado)', '').replace(' no Agregado Familiar', '')}</span>
          <span class="font-mono" style="color: ${it.color}">${formatNumberPT(it.row.valorNum, '%')}</span>
        </div>
        <div class="pulse-row-meta">
          <span>${it.sub}</span>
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
    const rPhoneHome = findRow(23);

    const kpis = [
      {
        label: 'Digital (7d)',
        icon: '#i-smartphone',
        value: rDig ? formatNumberPT(rDig.valorNum, '%') : '—',
        sub: rDigVol ? formatCompactPT(rDigVol.valorNum) : '',
        meta: 'CS Research (15+)',
        accent: 'var(--brand)'
      },
      {
        label: 'Televisão (7d)',
        icon: '#i-tv',
        value: rTv ? formatNumberPT(rTv.valorNum, '%') : '—',
        sub: rTvVol ? formatCompactPT(rTvVol.valorNum) : '',
        meta: 'CS Research (15+)',
        accent: 'var(--blue)'
      },
      {
        label: 'Notícias Rádio',
        icon: '#i-radio',
        value: rRadioNews ? formatNumberPT(rRadioNews.valorNum, '%') : '—',
        sub: '1.º nacional',
        meta: 'Afrobarometer R9',
        accent: 'var(--emerald)'
      },
      {
        label: 'Internet Geral',
        icon: '#i-globe',
        value: rInternet ? formatCompactPT(rInternet.valorNum) : '—',
        sub: '19,8%',
        meta: 'DataReportal 2026',
        accent: 'var(--purple)'
      },
      {
        label: 'Lares Telemóvel',
        icon: '#i-home',
        value: rPhoneHome ? formatNumberPT(rPhoneHome.valorNum, '%') : '—',
        sub: '',
        meta: 'INE · IOF 2022',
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
          ${k.sub ? `<span class="kpi-sub">${k.sub}</span>` : ''}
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
        <div class="lbl">TV + Redes Sociais</div>
        <div class="desc">Consumo híbrido semanal</div>
      </div>
      <div class="segment-box">
        <div class="val">${formatNumberPT(rSocialOnly.valorNum, '%')}</div>
        <div class="lbl">Apenas Redes Sociais</div>
        <div class="desc">Público exclusivo digital</div>
      </div>
    `;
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
            tooltip: { callbacks: { label: (ctx) => ` ${ctx.raw.toLocaleString('pt-PT')} pessoas` } }
          },
          scales: {
            x: { grid: { display: false }, ticks: { color: c.text, font: { weight: '600' } } },
            y: { grid: { color: c.grid }, ticks: { callback: (v) => (v / 1e6).toLocaleString('pt-PT') + 'M' } }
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
          plugins: { legend: { display: false } },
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
          plugins: { legend: { display: false } },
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
              maxBarThickness: 30
            }
          ]
        },
        options: {
          indexAxis: 'y',
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            x: {
              grid: { color: c.grid },
              ticks: { callback: (v) => (v >= 1e6 ? (v / 1e6).toLocaleString('pt-PT') + 'M' : v / 1e3 + 'k') }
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
          plugins: { legend: { display: false } },
          scales: {
            x: { grid: { display: false }, ticks: { color: c.text, font: { weight: '600' } } },
            y: { max: 85, grid: { color: c.grid }, ticks: { callback: (v) => v + '%' } }
          }
        }
      });
    }

    // TV YouTube Official Subscribers
    const ytSubRows = datasetRows
      .filter((r) => r.dimensao_analise === 'Inscritos e Visualizações Digitais' && r.unidade === 'inscritos')
      .sort((a, b) => b.valorNum - a.valorNum);

    const ctxYtSubs = document.getElementById('chartTvYoutubeSubs');
    if (ctxYtSubs && ytSubRows.length > 0) {
      charts.ytSubs = new Chart(ctxYtSubs, {
        type: 'bar',
        data: {
          labels: ytSubRows.map((r) => r.canal_ou_meio),
          datasets: [
            {
              data: ytSubRows.map((r) => r.valorNum),
              backgroundColor: [c.coral, c.purple, c.brand, c.blue],
              borderRadius: 7,
              maxBarThickness: 42
            }
          ]
        },
        options: {
          indexAxis: 'y',
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            x: {
              grid: { color: c.grid },
              ticks: { callback: (v) => (v >= 1e6 ? (v / 1e6).toLocaleString('pt-PT') + 'M' : v / 1e3 + 'k') }
            },
            y: { grid: { display: false }, ticks: { color: c.text, font: { weight: '600' } } }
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
              maxBarThickness: 48
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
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
        plugins: { legend: { display: false } },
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

  function renderDashboardChannels() {
    const tbody = document.getElementById('dashChannelsTbody');
    if (!tbody) return;

    const q = (document.getElementById('dashChannelSearch')?.value || '').toLowerCase().trim();
    const badgeClass = (mc) => {
      if (mc === 'Rádio') return 'badge-radio';
      if (mc === 'Televisão') return 'badge-tv';
      if (mc === 'Digital e Internet') return 'badge-digital';
      return 'badge-imprensa';
    };

    const rows = catalogoRows.filter((r) => {
      if (dashChannelCat !== 'ALL' && r.macro_categoria !== dashChannelCat) return false;
      if (q) {
        const hay = `${r.canal_ou_plataforma} ${r.grupo_operador} ${r.inscritos_ou_visualizacoes} ${r.motivo_mais_consumido}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    tbody.innerHTML = rows
      .map(
        (r) => `
      <tr>
        <td><span class="rank-num">${r.ordem_relevancia_setorial}</span></td>
        <td style="min-width: 185px;">
          <div style="font-weight: 700;">${r.canal_ou_plataforma}</div>
          <div style="font-size: 0.73rem; color: var(--text-muted);">${r.grupo_operador}</div>
        </td>
        <td>
          <span class="badge ${badgeClass(r.macro_categoria)}">
            <svg class="icon icon-sm"><use href="${getCategoryIcon(r.macro_categoria)}"/></svg>
            <span>${r.macro_categoria === 'Digital e Internet' ? 'Digital' : r.macro_categoria}</span>
          </span>
        </td>
        <td style="min-width: 225px;">
          <span class="subs-highlight">${r.inscritos_ou_visualizacoes || r.metrica_oficial_verificada}</span>
        </td>
        <td class="reason-cell">${r.motivo_mais_consumido}</td>
      </tr>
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
        const hay = `${r.canal_ou_meio} ${r.indicador} ${r.fonte}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function renderDatasetTable() {
    const rows = getFilteredDataset();
    const countEl = document.getElementById('dsCount');
    if (countEl) countEl.textContent = `${rows.length} registos`;

    const tbody = document.getElementById('datasetTbody');
    if (!tbody) return;

    tbody.innerHTML = rows
      .map(
        (r) => `
      <tr>
        <td class="num-cell">${r.id_registo}</td>
        <td>
          <div style="font-weight: 700;">${r.canal_ou_meio}</div>
          <div style="font-size: 0.72rem; color: var(--text-muted);">${r.macro_categoria}</div>
        </td>
        <td>${r.indicador}</td>
        <td class="num-cell">${formatNumberPT(r.valorNum, r.unidade)} <span style="font-weight: 400; color: var(--text-muted);">${r.unidade === '%' ? '' : r.unidade}</span></td>
        <td style="font-size: 0.76rem; color: var(--text-muted);">${r.fonte} (${r.ano_dados})</td>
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

    fillSelect('dsFonte', unique(datasetRows.map((r) => r.fonte)), 'Todas as Fontes');
    fillSelect('dsDimensao', unique(datasetRows.map((r) => r.dimensao_analise)), 'Todas as Dimensões');
    fillSelect('dsMacro', unique(datasetRows.map((r) => r.macro_categoria)), 'Todas as Categorias');
  }

  function switchView(viewName, pushHash = true, scrollToChannels = false) {
    const valid = ['inicio', 'dashboard', 'dados'];
    const target = valid.includes(viewName) ? viewName : 'inicio';
    currentView = target;

    document.querySelectorAll('.view-section').forEach((sec) => sec.classList.remove('active'));
    document.getElementById(`view-${target}`)?.classList.add('active');

    document.querySelectorAll('[data-nav]').forEach((btn) => {
      if (btn.classList.contains('nav-item')) {
        btn.classList.toggle('active', btn.getAttribute('data-nav') === target);
      }
    });

    closeMobileDrawer();

    if (target === 'dashboard') {
      requestAnimationFrame(() => {
        renderAllCharts();
        if (scrollToChannels) {
          document.getElementById('channelsRankingSection')?.scrollIntoView({ behavior: 'smooth' });
        } else {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    if (pushHash) {
      history.replaceState(null, '', `#${target}`);
    }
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
    if (useEl) useEl.setAttribute('href', isDark ? '#i-sun' : '#i-moon');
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
    document.querySelectorAll('[data-nav]').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.preventDefault();
        switchView(el.getAttribute('data-nav'));
      });
    });

    // Pillar cards jump directly to Dashboard filtered by that category
    document.querySelectorAll('[data-jump-cat]').forEach((card) => {
      card.addEventListener('click', () => {
        dashChannelCat = card.getAttribute('data-jump-cat');
        document.querySelectorAll('[data-dcat]').forEach((p) => {
          p.classList.toggle('active', p.getAttribute('data-dcat') === dashChannelCat);
        });
        renderDashboardChannels();
        switchView('dashboard', true, true);
      });
    });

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

    document.querySelectorAll('[data-cs-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        csChartMode = btn.getAttribute('data-cs-mode');
        document.querySelectorAll('[data-cs-mode]').forEach((b) => b.classList.remove('btn-primary'));
        btn.classList.add('btn-primary');
        renderCsMainChart(getThemeColors());
      });
    });

    document.getElementById('mobileMenuBtn')?.addEventListener('click', () => {
      const drawer = document.getElementById('mobileDrawer');
      const btn = document.getElementById('mobileMenuBtn');
      const useEl = document.querySelector('#mobileMenuIcon use');
      if (!drawer) return;
      const isOpen = drawer.classList.toggle('open');
      btn?.setAttribute('aria-expanded', String(isOpen));
      if (useEl) useEl.setAttribute('href', isOpen ? '#i-close' : '#i-menu');
    });

    document.getElementById('themeToggle')?.addEventListener('click', () => {
      document.documentElement.classList.toggle('dark');
      const isDark = document.documentElement.classList.contains('dark');
      localStorage.setItem('mozMediaTheme', isDark ? 'dark' : 'light');
      updateThemeIcon();
      if (currentView === 'dashboard') renderAllCharts();
    });

    document.querySelectorAll('[data-dcat]').forEach((pill) => {
      pill.addEventListener('click', () => {
        dashChannelCat = pill.getAttribute('data-dcat');
        document.querySelectorAll('[data-dcat]').forEach((p) => p.classList.remove('active'));
        pill.classList.add('active');
        renderDashboardChannels();
      });
    });

    document.getElementById('dashChannelSearch')?.addEventListener('input', renderDashboardChannels);

    ['dsSearch', 'dsFonte', 'dsDimensao', 'dsMacro'].forEach((id) => {
      document.getElementById(id)?.addEventListener('input', renderDatasetTable);
    });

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

    // AI Assistant — Pill Bar (+, Input, Auto ⌄, Mic / Send)
    const aiForm = document.getElementById('aiForm');
    const aiInput = document.getElementById('aiInput');
    const aiPlusBtn = document.getElementById('aiPlusBtn');
    const aiPlusMenu = document.getElementById('aiPlusMenu');
    const aiModeBtn = document.getElementById('aiModeBtn');
    const aiModeMenu = document.getElementById('aiModeMenu');
    const aiModeLabel = document.getElementById('aiModeLabel');
    const aiActionBtn = document.getElementById('aiActionBtn');
    const aiThreadCard = document.getElementById('aiThreadCard');
    const aiCollapseBtn = document.getElementById('aiCollapseBtn');
    const aiClearBtn = document.getElementById('aiClearBtn');
    const aiNewChatItem = document.getElementById('aiNewChatItem');

    let recognition = null;
    let isListening = false;

    function syncActionIcon() {
      const hasText = Boolean(aiInput?.value.trim());
      const useEl = document.querySelector('#aiActionIcon use');
      if (!aiActionBtn || !useEl) return;
      if (hasText) {
        aiActionBtn.classList.add('has-text');
        aiActionBtn.classList.remove('listening');
        aiActionBtn.title = 'Enviar questão';
        useEl.setAttribute('href', '#i-send');
      } else {
        aiActionBtn.classList.remove('has-text');
        aiActionBtn.title = 'Entrada por voz';
        useEl.setAttribute('href', '#i-mic');
      }
    }

    function closePopovers() {
      aiPlusMenu?.classList.remove('open');
      aiModeMenu?.classList.remove('open');
    }

    aiPlusBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      aiModeMenu?.classList.remove('open');
      aiPlusMenu?.classList.toggle('open');
    });

    aiModeBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      aiPlusMenu?.classList.remove('open');
      aiModeMenu?.classList.toggle('open');
    });

    document.querySelectorAll('[data-ai-mode]').forEach((item) => {
      item.addEventListener('click', () => {
        assistantMode = item.getAttribute('data-ai-mode') || 'Auto';
        if (aiModeLabel) aiModeLabel.textContent = assistantMode;
        document.querySelectorAll('[data-ai-mode]').forEach((el) => el.classList.remove('selected'));
        item.classList.add('selected');
        closePopovers();
      });
    });

    document.querySelectorAll('[data-ask]').forEach((item) => {
      item.addEventListener('click', () => {
        const q = item.getAttribute('data-ask');
        closePopovers();
        if (q) sendAssistantMessage(q);
      });
    });

    function clearConversation() {
      chatHistory = [];
      const box = document.getElementById('aiMessages');
      if (box) box.innerHTML = '';
      aiThreadCard?.classList.remove('open');
      closePopovers();
    }

    aiClearBtn?.addEventListener('click', clearConversation);
    aiNewChatItem?.addEventListener('click', () => {
      clearConversation();
      aiInput?.focus();
    });

    aiCollapseBtn?.addEventListener('click', () => {
      aiThreadCard?.classList.remove('open');
    });

    aiInput?.addEventListener('input', syncActionIcon);
    aiInput?.addEventListener('focus', () => {
      if (document.getElementById('aiMessages')?.children.length > 0) {
        aiThreadCard?.classList.add('open');
      }
    });

    function toggleVoiceInput() {
      const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SpeechRec) {
        aiThreadCard?.classList.add('open');
        appendChatBubble('assistant', 'O reconhecimento de voz não é suportado neste navegador. Escreva a sua questão na barra abaixo.', 'Voz indisponível');
        aiInput?.focus();
        return;
      }

      if (isListening && recognition) {
        recognition.stop();
        return;
      }

      recognition = new SpeechRec();
      recognition.lang = 'pt-PT';
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => {
        isListening = true;
        aiActionBtn?.classList.add('listening');
      };

      recognition.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript?.trim();
        if (transcript && aiInput) {
          aiInput.value = transcript;
          syncActionIcon();
          sendAssistantMessage(transcript);
          aiInput.value = '';
          syncActionIcon();
        }
      };

      recognition.onend = () => {
        isListening = false;
        aiActionBtn?.classList.remove('listening');
        syncActionIcon();
      };

      recognition.onerror = () => {
        isListening = false;
        aiActionBtn?.classList.remove('listening');
      };

      recognition.start();
    }

    aiActionBtn?.addEventListener('click', () => {
      const text = aiInput?.value.trim();
      if (text) {
        aiInput.value = '';
        syncActionIcon();
        sendAssistantMessage(text);
      } else {
        toggleVoiceInput();
      }
    });

    aiForm?.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = aiInput?.value.trim();
      if (!text) return;
      aiInput.value = '';
      syncActionIcon();
      closePopovers();
      sendAssistantMessage(text);
    });

    document.addEventListener('click', (e) => {
      if (!e.target.closest('.ai-pill-wrap')) {
        closePopovers();
      }
    });
  }

  function escapeHTML(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatSafeMarkdown(text) {
    return escapeHTML(text)
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.+?)\*/g, '<em>$1</em>')
      .replace(/`(.+?)`/g, '<code>$1</code>')
      .replace(/\n/g, '<br/>');
  }

  function appendChatBubble(role, text, metaLabel = '', outOfScope = false) {
    const box = document.getElementById('aiMessages');
    if (!box) return null;
    const div = document.createElement('div');
    div.className = `ai-msg ${role === 'user' ? 'ai-msg-user' : 'ai-msg-bot'}${outOfScope ? ' out-of-scope' : ''}`;
    div.innerHTML =
      (role === 'user' ? escapeHTML(text) : formatSafeMarkdown(text)) +
      (metaLabel ? `<div class="ai-msg-meta">${escapeHTML(metaLabel)}</div>` : '');
    box.appendChild(div);
    box.scrollTop = box.scrollHeight;
    return div;
  }

  function offlineClientAssistant(question) {
    const norm = question.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const domainTerms = [
      'sistema', 'plataforma', 'dashboard', 'mozmedia', 'best channels', 'catalogo', 'base', 'dados',
      'csv', 'mongodb', 'mocambique', 'canal', 'canais', 'meio', 'meios', 'radio', 'televisao', 'tv',
      'digital', 'internet', 'redes sociais', 'imprensa', 'jornal', 'outdoor', 'telemovel', 'rm',
      'forcom', 'miramar', 'tvm', 'stv', 'sucesso', 'whatsapp', 'facebook', 'tiktok', 'youtube',
      'linkedin', 'instagram', 'messenger', 'twitter', 'o pais', 'noticias', 'carta', 'cs research',
      'ine', 'iof', 'afrobarometer', 'datareportal', 'statcounter', 'ipsos', 'geopoll', 'alcance', 'share',
      'inscritos', 'visualizacoes', 'views', 'ola', 'oi', 'ajuda', 'como funciona'
    ];
    const inScope = domainTerms.some((kw) => {
      const esc = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return new RegExp(`(?:^|[^a-z0-9])${esc}(?:$|[^a-z0-9])`).test(norm);
    });
    if (!inScope) {
      return {
        reply: 'Apenas respondo a questões sobre o sistema **MozMedia Pulse** e os canais de Moçambique nele registados.',
        model: 'gpt-oss-20b',
        inScope: false
      };
    }

    const chMatch = catalogoRows.filter((c) =>
      norm.includes(c.canal_ou_plataforma.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(' ')[0])
    );
    if (chMatch.length > 0) {
      return {
        reply: chMatch
          .slice(0, 3)
          .map((c) => `- **${c.canal_ou_plataforma}**: ${c.inscritos_ou_visualizacoes} — ${c.motivo_mais_consumido}`)
          .join('\n'),
        model: 'gpt-oss-20b',
        inScope: true
      };
    }

    return {
      reply:
        '- **Digital (7d):** 72,0% (13,5M)\n- **TV (7d):** 70,0% (13,1M)\n- **Rádio Notícias:** 53,0%\n- **TV Miramar:** 1,25M inscritos YouTube\n- **TV Sucesso:** +101M views YouTube',
      model: 'gpt-oss-20b',
      inScope: true
    };
  }

  async function sendAssistantMessage(userText) {
    const actionBtn = document.getElementById('aiActionBtn');
    document.getElementById('aiThreadCard')?.classList.add('open');
    appendChatBubble('user', userText);
    const loadingEl = appendChatBubble('assistant', '...');
    if (actionBtn) actionBtn.disabled = true;

    try {
      let data = null;
      if (window.location.protocol.startsWith('http')) {
        const resp = await fetch('./api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ message: userText, mode: assistantMode, history: chatHistory })
        });
        if (resp.ok) data = await resp.json();
      }
      if (!data) data = offlineClientAssistant(userText);

      loadingEl?.remove();
      appendChatBubble('assistant', data.reply, `${data.model || 'gpt-oss-20b'} · ${assistantMode}`, data.inScope === false);

      if (data.inScope !== false) {
        chatHistory.push({ role: 'user', content: userText });
        chatHistory.push({ role: 'assistant', content: data.reply });
        if (chatHistory.length > 8) chatHistory = chatHistory.slice(-8);
      }
    } catch (_) {
      loadingEl?.remove();
      const fallback = offlineClientAssistant(userText);
      appendChatBubble('assistant', fallback.reply, fallback.model, fallback.inScope === false);
    } finally {
      if (actionBtn) actionBtn.disabled = false;
    }
  }

  async function init() {
    if (localStorage.getItem('mozMediaTheme') === 'dark') {
      document.documentElement.classList.add('dark');
    }
    updateThemeIcon();

    await loadAllData();

    populateFilters();
    renderHeroPulse();
    renderKPIs();
    renderBehavioralSegments();
    renderDashboardChannels();
    renderDatasetTable();
    bindEvents();

    const initialHash = window.location.hash.replace('#', '');
    if (['inicio', 'dashboard', 'dados'].includes(initialHash)) {
      switchView(initialHash, false);
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
