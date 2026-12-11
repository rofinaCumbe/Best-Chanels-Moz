(function () {
  'use strict';

  let canaisRanking = [];
  let organizacoes = [];
  let estacoes = [];
  let operadoras = [];
  let relacoes = { gruposResumo: [], canaisTvOperadoras: [] };

  let charts = {};
  let currentView = 'inicio';
  let activeTypeFilter = 'ALL';
  let assistantMode = 'Auto';
  let chatHistory = [];

  function computeRelationalClient(orgs, ests, ops) {
    const opMap = Object.fromEntries(ops.map((o) => [o.operadora_id, o]));
    const gruposResumo = orgs.map((org) => {
      const owned = ests.filter((e) => e.org_id === org.org_id);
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

    const canaisTvOperadoras = ests
      .filter((e) => e.tipo_meio === 'Televisão')
      .map((tv) => {
        const org = orgs.find((o) => o.org_id === tv.org_id);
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

  async function loadAllData() {
    const txtDesktop = document.getElementById('dataSourceText');

    if (window.location.protocol.startsWith('http')) {
      try {
        const res = await fetch('./api/bundle', { cache: 'no-store' });
        if (res.ok) {
          const b = await res.json();
          canaisRanking = b.canais || [];
          organizacoes = b.organizacoes || [];
          estacoes = b.estacoes || [];
          operadoras = b.operadoras || [];
          relacoes = b.relacoes || computeRelationalClient(organizacoes, estacoes, operadoras);
          if (txtDesktop) {
            txtDesktop.textContent = b.source === 'mongodb' ? `MongoDB (${b.database})` : `${canaisRanking.length} Canais Ativos`;
          }
          return;
        }
      } catch (_) {}
    }

    canaisRanking = window.EMBEDDED_RANKING_CANAIS || [];
    const rel = window.EMBEDDED_RELATIONAL_DB || {};
    organizacoes = rel.organizacoes || [];
    estacoes = rel.estacoes_canais || [];
    operadoras = rel.operadoras_distribuicao || [];
    relacoes = computeRelationalClient(organizacoes, estacoes, operadoras);
    if (txtDesktop) txtDesktop.textContent = `${canaisRanking.length} Canais Verificados`;
  }

  function escapeHTML(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getThemeColors() {
    const isDark = document.documentElement.classList.contains('dark');
    return {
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

  function getTypeBadgeClass(tipo) {
    if (tipo === 'Rádio') return 'badge-radio';
    if (tipo === 'Televisão') return 'badge-tv';
    if (tipo === 'Plataforma Digital') return 'badge-digital';
    return 'badge-imprensa';
  }

  function getTypeIcon(tipo) {
    if (tipo === 'Rádio') return '#i-radio';
    if (tipo === 'Televisão') return '#i-tv';
    if (tipo === 'Plataforma Digital') return '#i-smartphone';
    return '#i-newspaper';
  }

  function natureBadgeClass(nat) {
    if (nat === 'Pública') return 'nat-publica';
    if (nat === 'Privada' || nat === 'Global') return 'nat-privada';
    return 'nat-comunitaria';
  }

  // Render Hero Top 5 Specific Channels (NEVER generic categories!)
  function renderHeroTopChannels() {
    const totalEl = document.getElementById('heroTotalCanais');
    if (totalEl) totalEl.textContent = String(canaisRanking.length);

    const box = document.getElementById('heroTopChannels');
    if (!box) return;

    const top5 = canaisRanking.slice(0, 5);
    const barWidths = [100, 90, 84, 78, 72];
    const barColors = ['var(--emerald)', 'var(--purple)', 'var(--blue)', 'var(--brand)', 'var(--gold)'];

    box.innerHTML = top5
      .map(
        (c, i) => `
      <div class="pulse-row" style="cursor:pointer;" data-open-channel="${escapeHTML(c.canal_id)}">
        <div class="pulse-row-top">
          <span>#${c.rank} ${escapeHTML(c.nome.split('(')[0].trim())}</span>
          <span class="badge ${getTypeBadgeClass(c.tipo)}">${escapeHTML(c.tipo === 'Plataforma Digital' ? 'Digital' : c.tipo)}</span>
        </div>
        <div class="pulse-row-meta">
          <span>${escapeHTML(c.metrica_consumo)}</span>
        </div>
        <div class="mini-progress">
          <div class="mini-progress-fill" style="width: ${barWidths[i]}%; background: ${barColors[i]}"></div>
        </div>
      </div>
    `
      )
      .join('');

    box.querySelectorAll('[data-open-channel]').forEach((el) => {
      el.addEventListener('click', () => openChannelFiche(el.getAttribute('data-open-channel')));
    });
  }

  function destroyCharts() {
    Object.values(charts).forEach((ch) => {
      if (ch) ch.destroy();
    });
    charts = {};
  }

  function renderSpecificCharts() {
    destroyCharts();
    const c = getThemeColors();
    Chart.defaults.color = c.muted;
    Chart.defaults.font.family = "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";

    // 1. Specific TV Channels — YouTube Subscribers
    const ctxYt = document.getElementById('chartTvYoutube');
    if (ctxYt) {
      charts.yt = new Chart(ctxYt, {
        type: 'bar',
        data: {
          labels: ['TV Miramar', 'TV Sucesso', 'STV + STV Notícias', 'TVM 1'],
          datasets: [
            {
              data: [1250000, 566000, 160500, 115000],
              backgroundColor: [c.coral, c.purple, c.brand, c.blue],
              borderRadius: 6,
              maxBarThickness: 34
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

    // 2. Specific TV Channels — Share Auditado (%)
    const ctxShare = document.getElementById('chartTvShare');
    if (ctxShare) {
      charts.share = new Chart(ctxShare, {
        type: 'bar',
        data: {
          labels: ['TV Miramar (Urbano Ipsos)', 'TV Miramar (GeoPoll)', 'STV (GeoPoll)', 'TVM 1 (GeoPoll)'],
          datasets: [
            {
              data: [52.0, 33.0, 24.0, 15.0],
              backgroundColor: [c.coral, c.blue, c.brand, c.emerald],
              borderRadius: 6,
              maxBarThickness: 38
            }
          ]
        },
        options: {
          indexAxis: 'y',
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            x: { max: 60, grid: { color: c.grid }, ticks: { callback: (v) => v + '%' } },
            y: { grid: { display: false }, ticks: { color: c.text, font: { weight: '600' } } }
          }
        }
      });
    }

    // 3. Specific Digital Platforms — Contas em Moçambique
    const ctxPlat = document.getElementById('chartPlatforms');
    if (ctxPlat) {
      charts.plat = new Chart(ctxPlat, {
        type: 'bar',
        data: {
          labels: ['Facebook', 'TikTok (18+)', 'LinkedIn', 'Instagram', 'Messenger', 'X (Twitter)'],
          datasets: [
            {
              data: [4100000, 3700000, 880000, 729000, 368000, 150000],
              backgroundColor: [c.blue, c.coral, c.brand, c.purple, c.emerald, c.slate],
              borderRadius: 6,
              maxBarThickness: 44
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            x: { grid: { display: false }, ticks: { color: c.text, font: { weight: '600' } } },
            y: {
              grid: { color: c.grid },
              ticks: { callback: (v) => (v >= 1e6 ? (v / 1e6).toLocaleString('pt-PT') + 'M' : v / 1e3 + 'k') }
            }
          }
        }
      });
    }
  }

  function getFilteredRanking() {
    const q = (document.getElementById('rankSearch')?.value || '').toLowerCase().trim();
    const nat = document.getElementById('rankNatureza')?.value || 'ALL';
    const order = document.getElementById('rankOrder')?.value || 'asc';

    const list = canaisRanking.filter((c) => {
      if (activeTypeFilter !== 'ALL' && c.tipo !== activeTypeFilter) return false;
      if (nat !== 'ALL' && c.natureza !== nat) return false;
      if (q) {
        const hay = `${c.nome} ${c.grupo} ${c.provincia} ${c.metrica_consumo} ${c.porque_consumido}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return list.sort((a, b) => (order === 'desc' ? b.rank - a.rank : a.rank - b.rank));
  }

  function renderFullRankingTable() {
    const rows = getFilteredRanking();
    const countEl = document.getElementById('rankCount');
    if (countEl) countEl.textContent = `${rows.length} de ${canaisRanking.length} canais`;

    const tbody = document.getElementById('rankingTbody');
    if (!tbody) return;

    tbody.innerHTML = rows
      .map(
        (c) => `
      <tr>
        <td><span class="rank-num" style="${c.rank <= 5 ? 'background:var(--brand);color:#fff;' : ''}">${c.rank}º</span></td>
        <td style="min-width: 200px;">
          <div style="font-weight: 700; font-size: 0.87rem;">${escapeHTML(c.nome)}</div>
          <div style="font-size: 0.73rem; color: var(--text-muted);">${escapeHTML(c.grupo)}</div>
        </td>
        <td style="min-width: 150px;">
          <span class="badge ${getTypeBadgeClass(c.tipo)}">
            <svg class="icon icon-sm"><use href="${getTypeIcon(c.tipo)}"/></svg>
            <span>${escapeHTML(c.tipo === 'Plataforma Digital' ? 'Digital' : c.tipo)}</span>
          </span>
          <div style="font-size: 0.71rem; color: var(--text-faint); margin-top: 3px;">${escapeHTML(c.natureza)} &middot; ${escapeHTML(c.provincia)}</div>
        </td>
        <td style="min-width: 230px;">
          <span class="subs-highlight">${escapeHTML(c.metrica_consumo)}</span>
          <div style="font-size: 0.69rem; color: var(--text-faint); margin-top: 2px;">Fonte: ${escapeHTML(c.fonte)}</div>
        </td>
        <td class="reason-cell">${escapeHTML(c.porque_consumido)}</td>
        <td>
          <button type="button" class="btn" style="padding: 0.3rem 0.6rem; font-size: 0.73rem;" data-fiche-canal="${escapeHTML(c.canal_id)}">
            Ficha
          </button>
        </td>
      </tr>
    `
      )
      .join('');

    tbody.querySelectorAll('[data-fiche-canal]').forEach((btn) => {
      btn.addEventListener('click', () => openChannelFiche(btn.getAttribute('data-fiche-canal')));
    });
  }

  function openChannelFiche(canalId) {
    const ch = canaisRanking.find((c) => c.canal_id === canalId);
    if (!ch) return;
    const org = ch.org_id ? organizacoes.find((o) => o.org_id === ch.org_id) : null;
    const opMap = Object.fromEntries(operadoras.map((o) => [o.operadora_id, o.nome_comercial]));

    const backdrop = document.getElementById('ficheModalBackdrop');
    const logoEl = document.getElementById('ficheLogo');
    const titleEl = document.getElementById('ficheModalTitle');
    const subEl = document.getElementById('ficheModalSub');
    const bodyEl = document.getElementById('ficheModalBody');

    if (logoEl) {
      logoEl.textContent = org ? org.sigla_logo : `#${ch.rank}`;
      logoEl.style.background = org?.cor_marca || '#0d7a6f';
    }
    if (titleEl) titleEl.textContent = `#${ch.rank} ${ch.nome}`;
    if (subEl) subEl.textContent = `${ch.tipo} · ${ch.natureza} · ${ch.grupo}`;

    const opsNames = (ch.operadoras_tv || []).map((id) => opMap[id] || id);
    const webHtml =
      ch.website && ch.website.startsWith('http')
        ? `<a href="${escapeHTML(ch.website)}" target="_blank" rel="noopener" style="color:var(--brand);">${escapeHTML(ch.website)}</a>`
        : escapeHTML(ch.website || 'Não divulgado');

    if (bodyEl) {
      bodyEl.innerHTML = `
        <div class="fiche-grid">
          <div class="fiche-field"><div class="fiche-field-label">Posição no Ranking Geral</div><div class="fiche-field-val">${ch.rank}.º lugar de ${canaisRanking.length} canais</div></div>
          <div class="fiche-field"><div class="fiche-field-label">Proprietário / Grupo</div><div class="fiche-field-val">${escapeHTML(org ? org.nome_oficial : ch.grupo)}</div></div>
          <div class="fiche-field"><div class="fiche-field-label">Ano de Fundação</div><div class="fiche-field-val">${ch.ano_fundacao || 'N/D'}</div></div>
          <div class="fiche-field"><div class="fiche-field-label">Cobertura / Província</div><div class="fiche-field-val">${escapeHTML(ch.provincia)}</div></div>
          <div class="fiche-field"><div class="fiche-field-label">Sinal &amp; Distribuição</div><div class="fiche-field-val">${escapeHTML(ch.sinal_distribuicao)}</div></div>
          <div class="fiche-field"><div class="fiche-field-label">Website Oficial</div><div class="fiche-field-val">${webHtml}</div></div>
        </div>

        ${
          opsNames.length > 0
            ? `<div class="fiche-field"><div class="fiche-field-label">Operadoras de TV Onde Está Disponível (${opsNames.length})</div><div class="tag-list" style="margin-top:0.35rem;">${opsNames.map((n) => `<span class="mini-tag">${escapeHTML(n)}</span>`).join('')}</div></div>`
            : ''
        }

        <div class="fiche-field">
          <div class="fiche-field-label">Métrica Verificada de Consumo</div>
          <div class="fiche-field-val">${escapeHTML(ch.metrica_consumo)}</div>
        </div>

        <div class="fiche-field">
          <div class="fiche-field-label">Por Que Tem Este Consumo</div>
          <div class="fiche-field-val" style="font-weight:400;">${escapeHTML(ch.porque_consumido)}</div>
        </div>

        ${
          org
            ? `<div class="fiche-field"><div class="fiche-field-label">Sede Institucional do Grupo</div><div class="fiche-field-val" style="font-weight:400;">${escapeHTML(org.sede)} &middot; ${escapeHTML(org.contactos_publicos)}</div></div>`
            : ''
        }

        <div style="font-size:0.74rem;color:var(--text-faint);">Fonte: ${escapeHTML(ch.fonte)} &middot; Verificado em 2026-12-11</div>
      `;
    }
    backdrop?.classList.add('open');
  }

  function openOrgFiche(orgId) {
    const org = organizacoes.find((o) => o.org_id === orgId);
    if (!org) return;
    const owned = canaisRanking.filter((c) => c.org_id === orgId);

    const backdrop = document.getElementById('ficheModalBackdrop');
    const logoEl = document.getElementById('ficheLogo');
    const titleEl = document.getElementById('ficheModalTitle');
    const subEl = document.getElementById('ficheModalSub');
    const bodyEl = document.getElementById('ficheModalBody');

    if (logoEl) {
      logoEl.textContent = org.sigla_logo;
      logoEl.style.background = org.cor_marca || '#0d7a6f';
    }
    if (titleEl) titleEl.textContent = org.nome_comercial;
    if (subEl) subEl.textContent = org.nome_oficial;

    if (bodyEl) {
      bodyEl.innerHTML = `
        <div class="fiche-grid">
          <div class="fiche-field"><div class="fiche-field-label">Tipo &amp; Natureza</div><div class="fiche-field-val">${escapeHTML(org.tipo_organizacao)} (${escapeHTML(org.natureza)})</div></div>
          <div class="fiche-field"><div class="fiche-field-label">Proprietário</div><div class="fiche-field-val">${escapeHTML(org.proprietario_grupo)}</div></div>
          <div class="fiche-field"><div class="fiche-field-label">Fundação</div><div class="fiche-field-val">${org.ano_fundacao}</div></div>
          <div class="fiche-field"><div class="fiche-field-label">Sede</div><div class="fiche-field-val">${escapeHTML(org.sede)} (${escapeHTML(org.provincia)})</div></div>
        </div>
        <div class="fiche-field">
          <div class="fiche-field-label">Canais Específicos Deste Grupo no Ranking (${owned.length})</div>
          <div class="tag-list" style="margin-top:0.35rem;">
            ${owned.map((c) => `<span class="mini-tag">#${c.rank} ${escapeHTML(c.nome)} (${escapeHTML(c.tipo)})</span>`).join('')}
          </div>
        </div>
      `;
    }
    backdrop?.classList.add('open');
  }

  function renderGroupsAndOperators() {
    const opOrder = ['OP_TMT', 'OP_DSTV', 'OP_GOTV', 'OP_ZAP', 'OP_TVCABO', 'OP_STARTIMES'];
    const tbodyTv = document.getElementById('relTvOpsTbody');
    if (tbodyTv) {
      tbodyTv.innerHTML = (relacoes.canaisTvOperadoras || [])
        .map(
          (tv) => `
        <tr>
          <td style="font-weight:700;">${escapeHTML(tv.nome_comercial)}</td>
          <td style="font-size:0.77rem;color:var(--text-muted);">${escapeHTML(tv.grupo)}</td>
          <td class="num-cell">${tv.operadoras_count} / 6</td>
          ${opOrder
            .map((opId) =>
              tv.operadoras_ids.includes(opId)
                ? `<td><span class="op-check">&#10003;</span></td>`
                : `<td><span class="op-dash">&mdash;</span></td>`
            )
            .join('')}
          <td style="font-size:0.75rem;color:var(--text-muted);">${tv.servicos_streaming.length ? escapeHTML(tv.servicos_streaming.join(', ')) : '—'}</td>
        </tr>
      `
        )
        .join('');
    }

    const tbodyG = document.getElementById('relGroupsTbody');
    if (tbodyG) {
      tbodyG.innerHTML = (relacoes.gruposResumo || [])
        .map(
          (g) => `
        <tr>
          <td>
            <button type="button" class="ai-mini-btn" style="padding:0;font-weight:700;font-size:0.83rem;color:var(--brand);" data-open-org="${escapeHTML(g.org_id)}">
              ${escapeHTML(g.nome_comercial)}
            </button>
            <div style="font-size:0.71rem;color:var(--text-muted);">Fund. ${g.ano_fundacao} &middot; ${escapeHTML(g.provincia)}</div>
          </td>
          <td><span class="nature-badge ${natureBadgeClass(g.natureza)}">${escapeHTML(g.natureza)}</span></td>
          <td class="num-cell">${g.total_tv}</td>
          <td class="num-cell">${g.total_radio}</td>
          <td class="num-cell">${g.total_imprensa}</td>
          <td class="num-cell">${g.canais_digitais_proprios}</td>
          <td class="num-cell">${g.operadoras_count}</td>
          <td style="font-size:0.75rem;color:var(--text-muted);">${escapeHTML(g.cobertura_geografica)}</td>
        </tr>
      `
        )
        .join('');

      tbodyG.querySelectorAll('[data-open-org]').forEach((b) => {
        b.addEventListener('click', () => openOrgFiche(b.getAttribute('data-open-org')));
      });
    }

    const defaults = ['ORG_MIRAMAR', 'ORG_SOICO', 'ORG_RM'];
    ['cmpOrg1', 'cmpOrg2', 'cmpOrg3'].forEach((id, idx) => {
      const el = document.getElementById(id);
      if (!el || el.options.length > 0) return;
      el.innerHTML = organizacoes.map((o) => `<option value="${escapeHTML(o.org_id)}">${escapeHTML(o.nome_comercial)}</option>`).join('');
      if (defaults[idx]) el.value = defaults[idx];
    });

    renderComparatorCards();
  }

  function renderComparatorCards() {
    const ids = [
      document.getElementById('cmpOrg1')?.value,
      document.getElementById('cmpOrg2')?.value,
      document.getElementById('cmpOrg3')?.value
    ].filter(Boolean);

    const box = document.getElementById('compareContainer');
    if (!box) return;

    box.innerHTML = ids
      .map((id) => {
        const g = (relacoes.gruposResumo || []).find((x) => x.org_id === id);
        if (!g) return '';
        return `
        <div class="compare-col">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong>${escapeHTML(g.nome_comercial)}</strong>
            <span class="nature-badge ${natureBadgeClass(g.natureza)}">${escapeHTML(g.natureza)}</span>
          </div>
          <div class="compare-stat-row"><span>Canais de Televisão</span><strong class="font-mono">${g.total_tv}</strong></div>
          <div class="compare-stat-row"><span>Estações de Rádio</span><strong class="font-mono">${g.total_radio}</strong></div>
          <div class="compare-stat-row"><span>Jornais</span><strong class="font-mono">${g.total_imprensa}</strong></div>
          <div class="compare-stat-row"><span>Canais Digitais</span><strong class="font-mono">${g.canais_digitais_proprios}</strong></div>
          <div class="compare-stat-row"><span>Operadoras TV</span><strong class="font-mono">${g.operadoras_count}</strong></div>
        </div>
      `;
      })
      .join('');
  }

  function switchView(viewName, pushHash = true, scrollToTable = false) {
    const valid = ['inicio', 'ranking', 'grupos'];
    const target = valid.includes(viewName) ? viewName : 'inicio';
    currentView = target;

    document.querySelectorAll('.view-section').forEach((sec) => sec.classList.remove('active'));
    document.getElementById(`view-${target}`)?.classList.add('active');

    document.querySelectorAll('[data-nav]').forEach((btn) => {
      if (btn.classList.contains('nav-item')) {
        btn.classList.toggle('active', btn.getAttribute('data-nav') === target);
      }
    });

    const drawer = document.getElementById('mobileDrawer');
    if (drawer?.classList.contains('open')) {
      drawer.classList.remove('open');
      document.querySelector('#mobileMenuIcon use')?.setAttribute('href', '#i-menu');
    }

    if (target === 'ranking') {
      requestAnimationFrame(() => {
        renderSpecificCharts();
        if (scrollToTable) {
          document.getElementById('fullRankingAnchor')?.scrollIntoView({ behavior: 'smooth' });
        } else {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    if (pushHash) history.replaceState(null, '', `#${target}`);
  }

  function downloadBlobCSV(filename, rows) {
    if (!rows.length) return;
    const headers = ['rank', 'nome', 'tipo', 'natureza', 'grupo', 'provincia', 'metrica_consumo', 'porque_consumido', 'fonte'];
    const esc = (val) => {
      const s = String(val ?? '');
      return s.includes(',') || s.includes('"') || s.includes('\n') ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    const csv = headers.join(',') + '\n' + rows.map((r) => headers.map((h) => esc(r[h])).join(',')).join('\n');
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

  // Fallback offline: NUNCA responde "Digital" genérico — cita sempre canais específicos e motivos!
  function offlineSpecificAssistant(question) {
    const norm = question.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const domainTerms = [
      'sistema', 'plataforma', 'dashboard', 'mozmedia', 'ranking', 'lista', 'mais consumido', 'mais consumidos',
      'menos consumido', 'menos consumidos', 'mais visto', 'mais ouvido', 'mais usado', 'lider', 'top',
      'mocambique', 'canal', 'canais', 'estacao', 'estacoes', 'meio', 'meios', 'radio', 'televisao', 'tv',
      'digital', 'redes sociais', 'imprensa', 'jornal', 'grupo', 'grupos', 'operadora', 'operadoras',
      'rm', 'miramar', 'tvm', 'stv', 'sucesso', 'tim', 'whatsapp', 'facebook', 'tiktok', 'youtube', 'youtub',
      'linkedin', 'instagram', 'o pais', 'noticias', 'carta', 'savana', 'pax', 'sfm', 'ola', 'oi', 'ajuda'
    ];
    const inScope = domainTerms.some((kw) => {
      const esc = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return new RegExp(`(?:^|[^a-z0-9])${esc}(?:$|[^a-z0-9])`).test(norm);
    });
    if (!inScope) {
      return {
        reply: 'Apenas respondo a questões sobre o sistema **MozMedia Pulse** e os 42 canais de comunicação de Moçambique nele registados.',
        model: 'gpt-oss-20b',
        inScope: false
      };
    }

    if (norm.includes('menos consumid') || norm.includes('ultimos')) {
      return {
        reply: canaisRanking
          .slice(-5)
          .map((c) => `- **#${c.rank} ${c.nome}** (*${c.provincia}*): ${c.porque_consumido}`)
          .join('\n'),
        model: 'gpt-oss-20b',
        inScope: true
      };
    }

    if (/\b(tv|televisao)\b/.test(norm)) {
      return {
        reply: canaisRanking
          .filter((c) => c.tipo === 'Televisão')
          .map((c, i) => `${i + 1}. **${c.nome}** (*#${c.rank} geral*): ${c.metrica_consumo} — ${c.porque_consumido}`)
          .join('\n'),
        model: 'gpt-oss-20b',
        inScope: true
      };
    }

    return {
      reply:
        '**Canais específicos mais consumidos em Moçambique:**\n' +
        canaisRanking
          .slice(0, 8)
          .map((c) => `${c.rank}. **${c.nome}** (*${c.tipo}*): ${c.metrica_consumo} — *Porquê:* ${c.porque_consumido}`)
          .join('\n'),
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
      if (!data) data = offlineSpecificAssistant(userText);

      loadingEl?.remove();
      appendChatBubble('assistant', data.reply, `${data.model || 'gpt-oss-20b'} · ${assistantMode}`, data.inScope === false);

      if (data.inScope !== false) {
        chatHistory.push({ role: 'user', content: userText });
        chatHistory.push({ role: 'assistant', content: data.reply });
        if (chatHistory.length > 8) chatHistory = chatHistory.slice(-8);
      }
    } catch (_) {
      loadingEl?.remove();
      const fallback = offlineSpecificAssistant(userText);
      appendChatBubble('assistant', fallback.reply, fallback.model, fallback.inScope === false);
    } finally {
      if (actionBtn) actionBtn.disabled = false;
    }
  }

  function updateThemeIcon() {
    const isDark = document.documentElement.classList.contains('dark');
    document.querySelector('#themeIcon use')?.setAttribute('href', isDark ? '#i-sun' : '#i-moon');
  }

  function bindEvents() {
    document.querySelectorAll('[data-nav]').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.preventDefault();
        switchView(el.getAttribute('data-nav'));
      });
    });

    document.querySelectorAll('[data-jump-type]').forEach((card) => {
      card.addEventListener('click', () => {
        activeTypeFilter = card.getAttribute('data-jump-type');
        document.querySelectorAll('[data-type]').forEach((p) => {
          p.classList.toggle('active', p.getAttribute('data-type') === activeTypeFilter);
        });
        renderFullRankingTable();
        switchView('ranking', true, true);
      });
    });

    document.querySelectorAll('[data-type]').forEach((pill) => {
      pill.addEventListener('click', () => {
        activeTypeFilter = pill.getAttribute('data-type');
        document.querySelectorAll('[data-type]').forEach((p) => p.classList.remove('active'));
        pill.classList.add('active');
        renderFullRankingTable();
      });
    });

    ['rankSearch', 'rankNatureza', 'rankOrder'].forEach((id) => {
      document.getElementById(id)?.addEventListener('input', renderFullRankingTable);
    });

    ['cmpOrg1', 'cmpOrg2', 'cmpOrg3'].forEach((id) => {
      document.getElementById(id)?.addEventListener('change', renderComparatorCards);
    });

    const modalBackdrop = document.getElementById('ficheModalBackdrop');
    document.getElementById('ficheCloseBtn')?.addEventListener('click', () => modalBackdrop?.classList.remove('open'));
    modalBackdrop?.addEventListener('click', (e) => {
      if (e.target === modalBackdrop) modalBackdrop.classList.remove('open');
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') modalBackdrop?.classList.remove('open');
    });

    document.getElementById('mobileMenuBtn')?.addEventListener('click', () => {
      const drawer = document.getElementById('mobileDrawer');
      const isOpen = drawer?.classList.toggle('open');
      document.querySelector('#mobileMenuIcon use')?.setAttribute('href', isOpen ? '#i-close' : '#i-menu');
    });

    document.getElementById('themeToggle')?.addEventListener('click', () => {
      document.documentElement.classList.toggle('dark');
      localStorage.setItem('mozMediaTheme', document.documentElement.classList.contains('dark') ? 'dark' : 'light');
      updateThemeIcon();
      if (currentView === 'ranking') renderSpecificCharts();
    });

    ['btnDownloadTop', 'btnDownloadMobile'].forEach((id) => {
      document.getElementById(id)?.addEventListener('click', () => {
        downloadBlobCSV('ranking_42_canais_comunicacao_mocambique.csv', canaisRanking);
      });
    });
    document.getElementById('btnDownloadFiltered')?.addEventListener('click', () => {
      downloadBlobCSV('canais_filtrados_mocambique.csv', getFilteredRanking());
    });

    window.addEventListener('hashchange', () => {
      const hash = window.location.hash.replace('#', '');
      if (hash) switchView(hash, false);
    });

    // AI Pill Bar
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
        useEl.setAttribute('href', '#i-send');
      } else {
        aiActionBtn.classList.remove('has-text');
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
    aiCollapseBtn?.addEventListener('click', () => aiThreadCard?.classList.remove('open'));
    aiInput?.addEventListener('input', syncActionIcon);

    function toggleVoiceInput() {
      const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SpeechRec) {
        aiInput?.focus();
        return;
      }
      if (isListening && recognition) {
        recognition.stop();
        return;
      }
      recognition = new SpeechRec();
      recognition.lang = 'pt-PT';
      recognition.onstart = () => {
        isListening = true;
        aiActionBtn?.classList.add('listening');
      };
      recognition.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript?.trim();
        if (transcript) {
          if (aiInput) aiInput.value = '';
          syncActionIcon();
          sendAssistantMessage(transcript);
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
      if (!e.target.closest('.ai-pill-wrap')) closePopovers();
    });
  }

  async function init() {
    if (localStorage.getItem('mozMediaTheme') === 'dark') {
      document.documentElement.classList.add('dark');
    }
    updateThemeIcon();

    await loadAllData();

    renderHeroTopChannels();
    renderFullRankingTable();
    renderGroupsAndOperators();
    bindEvents();

    const initialHash = window.location.hash.replace('#', '');
    if (['inicio', 'ranking', 'grupos'].includes(initialHash)) {
      switchView(initialHash, false);
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
