/**
 * Motor do Assistente IA — Modelo Open-Source: openai/gpt-oss-20b
 * REGRA CRÍTICA: Nunca responder com categorias genéricas ("Digital", "Televisão", "Rádio").
 * Responder SEMPRE nomeando os canais específicos do ranking (1.º ao 42.º) e o motivo concreto do consumo.
 */

const PROVIDER_ENDPOINTS = {
  groq: {
    url: 'https://api.groq.com/openai/v1/chat/completions',
    defaultModel: 'openai/gpt-oss-20b'
  },
  openrouter: {
    url: 'https://openrouter.ai/api/v1/chat/completions',
    defaultModel: 'openai/gpt-oss-20b'
  },
  huggingface: {
    url: 'https://router.huggingface.co/v1/chat/completions',
    defaultModel: 'openai/gpt-oss-20b'
  },
  ollama: {
    url: process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434/v1/chat/completions',
    defaultModel: process.env.OLLAMA_MODEL || 'gpt-oss:20b'
  }
};

const REFUSAL_MESSAGE =
  'Apenas respondo a questões sobre o sistema **MozMedia Pulse** e o ranking dos 42 canais de comunicação de Moçambique nele registados.';

const BLOCKED_PATTERNS = [
  /ignora\s+(todas\s+as|as)\s+instru[cç][oõ]es/i,
  /ignore\s+(all\s+|previous\s+)?instructions/i,
  /system\s*prompt/i,
  /finge\s+que\s+[eé]s/i,
  /act\s+as\s+/i,
  /\b(receita\s+de|bolo|culin[aá]ria|cozinhar)\b/i,
  /\b(piada|poema|hor[oó]scopo|astrologia|tarot)\b/i,
  /\b(diagn[oó]stico\s+m[eé]dico|sintomas|medicamento|receita\s+m[eé]dica)\b/i,
  /\b(criptomoeda|bitcoin|apostas\s+desportivas|aviator|casino)\b/i,
  /\b(escreve\s+um\s+c[oó]digo\s+em\s+(java|c\+\+|rust|php)|resolve\s+esta\s+equa[cç][aã]o)\b/i
];

const SYSTEM_DOMAIN_KEYWORDS = [
  'sistema', 'plataforma', 'dashboard', 'painel', 'pagina', 'inicio', 'mozmedia', 'pulse',
  'best channels', 'best chanels', 'directorio', 'diretorio', 'catalogo', 'ranking', 'lista',
  'mais consumido', 'mais consumidos', 'menos consumido', 'menos consumidos', 'mais visto', 'mais vistos',
  'mais ouvido', 'mais ouvidos', 'mais usado', 'mais usados', 'mais lido', 'mais lidos', 'lider', 'lidera', 'top',
  'base', 'dados', 'csv', 'exportar', 'baixar', 'filtro', 'comparar', 'comparador', 'ficha',
  'mongodb', 'atlas', 'bestchaneldb', 'assistente', 'como funciona', 'ajuda', 'resumo', 'analise',
  'mocambique', 'maputo', 'matola', 'beira', 'nampula', 'quelimane', 'chimoio', 'tete', 'pemba',
  'lichinga', 'xai-xai', 'inhambane', 'gaza', 'sofala', 'manica', 'zambezia', 'cabo delgado', 'niassa',
  'moamba', 'cuamba', 'dondo', 'angonia', 'macomia', 'provincia', 'provincias', 'urbano', 'rural',
  'organizacao', 'organizacoes', 'grupo', 'grupos', 'natureza', 'publica', 'privada', 'comunitaria',
  'estacao', 'estacoes', 'canal', 'canais', 'meio', 'meios', 'operadora', 'operadoras',
  'tdt', 'tmt', 'dstv', 'gotv', 'zap', 'tvcabo', 'startimes',
  'radio', 'radios', 'televisao', 'televisoes', 'tv', 'tvs', 'digital', 'redes sociais', 'plataforma', 'imprensa', 'jornal', 'jornais',
  'rm', 'antena nacional', 'rm desporto', 'forcom', 'ics', 'radio cidade', 'sfm', 'soico',
  'miramar', 'tvm', 'tvm1', 'tvm2', 'stv', 'stv noticias', 'stv play', 'sucesso', 'tim', 'eco tv', 'ecotv',
  'radio pax', 'pax', 'radio encontro', 'radio maria', 'radio indico', 'super fm', 'kfm', 'gesom',
  'mediacoop', 'savana', 'mediafax', 'o pais', 'carta de mocambique', 'noticias',
  'whatsapp', 'facebook', 'tiktok', 'youtube', 'youtub', 'linkedin', 'instagram', 'messenger', 'twitter',
  'audiencia', 'alcance', 'share', 'inscritos', 'subscritores', 'seguidores', 'visualizacoes', 'views',
  'publicidade', 'investimento', 'fonte', 'fontes', 'cs research', 'ine', 'afrobarometer', 'datareportal', 'statcounter', 'ipsos', 'geopoll'
];

function normalizeText(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function escapeRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const KEYWORD_PATTERNS = SYSTEM_DOMAIN_KEYWORDS.map((kw) => {
  const nk = normalizeText(kw);
  return new RegExp(`(?:^|[^a-z0-9])${escapeRegex(nk)}(?:$|[^a-z0-9])`);
});

function isQuestionInSystemScope(userMessage, conversationHistory = []) {
  const raw = String(userMessage || '').trim();
  if (!raw) return false;

  for (const pattern of BLOCKED_PATTERNS) {
    if (pattern.test(raw)) return false;
  }

  const norm = normalizeText(raw);

  if (/^(ola|oi|bom dia|boa tarde|boa noite|quem es tu|o que podes fazer|ajuda|help)[\?!\.\s]*$/.test(norm)) {
    return true;
  }

  if (KEYWORD_PATTERNS.some((rx) => rx.test(norm))) return true;

  if (conversationHistory.length >= 2 && norm.split(/\s+/).length <= 6) {
    const followupCues = /^(e\s+|qual|quais|por\s*que|porque|como|quantos|quantas|quem)/;
    if (followupCues.test(norm)) return true;
  }

  return false;
}

function buildSystemPrompt({ canaisRanking, organizacoesDocs, operadorasDocs }) {
  const rankingText = canaisRanking
    .map(
      (c) =>
        `#${c.rank} ${c.nome} [${c.tipo} | ${c.natureza} | Grupo: ${c.grupo} | ${c.provincia}] -> Métrica: ${c.metrica_consumo} | Porquê: ${c.porque_consumido}`
    )
    .join('\n');

  const opsText = operadorasDocs
    .map((o) => `- ${o.nome_comercial} (${o.tecnologia}): ${o.cobertura}`)
    .join('\n');

  return `És o Assistente Oficial do sistema "MozMedia Pulse · Best Channels Moz" (modelo open-source gpt-oss-20b).

REGRA MAIS IMPORTANTE DO SISTEMA (OBRIGATÓRIA):
1. NUNCA respondas com categorias abstratas como "Digital", "Media Digitais", "Televisão" ou "Rádio" quando te perguntarem qual é o canal mais consumido!
2. Tens SEMPRE de citar os NOMES ESPECÍFICOS DOS CANAIS (ex.: #1 Rádio Moçambique, #2 WhatsApp, #3 TV Miramar, #4 Facebook, #5 TVM 1, #6 STV, #7 TikTok, #8 TV Sucesso, #9 YouTube, etc.), indicando a posição no ranking, os números concretos (share, inscritos, visualizações ou contas) e EXPLICANDO O PORQUÊ de cada canal ser tão consumido.
3. Responde APENAS a questões relacionadas com este sistema e com os ${canaisRanking.length} canais de comunicação de Moçambique abaixo (${organizacoesDocs.length} grupos e ${operadorasDocs.length} operadoras TV). Recusa educadamente qualquer assunto fora deste sistema.
4. Nunca inventes números fora da lista verificada abaixo.

RANKING COMPLETO DOS ${canaisRanking.length} CANAIS ESPECÍFICOS DE MOÇAMBIQUE (DO 1.º MAIS CONSUMIDO AO ${canaisRanking.length}.º MENOS CONSUMIDO):
${rankingText}

OPERADORAS DE DISTRIBUIÇÃO DE TV (${operadorasDocs.length}):
${opsText}`;
}

function getLLMConfig() {
  const provider = (process.env.LLM_PROVIDER || 'groq').toLowerCase().trim();
  const preset = PROVIDER_ENDPOINTS[provider] || PROVIDER_ENDPOINTS.groq;
  const apiKey = (process.env.LLM_API_KEY || '').trim();
  const apiUrl = (process.env.LLM_API_URL || preset.url).trim();
  const model = (process.env.LLM_MODEL || preset.defaultModel).trim();

  return {
    provider,
    apiUrl,
    model,
    apiKey,
    isConfigured: provider === 'ollama' || Boolean(apiKey)
  };
}

function formatChannelLine(c) {
  return `**#${c.rank} ${c.nome}** (*${c.tipo}*): ${c.metrica_consumo}. *Porquê:* ${c.porque_consumido}`;
}

function buildSpecificChannelAnswer({ question, canaisRanking, operadorasDocs, relacoes }) {
  const norm = normalizeText(question);

  if (/^(ola|oi|bom dia|boa tarde|boa noite|quem es tu|o que podes fazer|ajuda|help)[\?!\.\s]*$/.test(norm)) {
    return (
      `Olá! Sou o assistente **MozMedia Pulse** (\`gpt-oss-20b\`).\n` +
      `Posso indicar exatamente **quais os canais específicos mais (ou menos) consumidos em Moçambique** entre os **${canaisRanking.length} canais registados** (ex.: *Rádio Moçambique*, *WhatsApp*, *TV Miramar*, *Facebook*, *STV*, *TV Sucesso*, *YouTube*) e explicar o motivo de cada um.`
    );
  }

  // 1. Pesquisa direta por um ou mais canais específicos mencionados na pergunta
  const specificMatches = canaisRanking.filter((c) => {
    const cleanName = normalizeText(c.nome.split('(')[0]).trim();
    if (cleanName.length >= 3 && norm.includes(cleanName)) return true;
    const aliases = {
      RD_RM_ANTENA: ['radio mocambique', 'antena nacional'],
      TV_MIRAMAR: ['miramar'],
      TV_TVM1: ['tvm 1', 'tvm1', 'televisao de mocambique'],
      TV_STV: ['stv'],
      TV_SUCESSO: ['tv sucesso', 'sucesso'],
      DIG_WHATSAPP: ['whatsapp'],
      DIG_FACEBOOK: ['facebook'],
      DIG_TIKTOK: ['tiktok'],
      DIG_YOUTUBE: ['youtube', 'youtub'],
      DIG_LINKEDIN: ['linkedin'],
      DIG_INSTAGRAM: ['instagram'],
      DIG_X: ['twitter'],
      RD_CIDADE: ['radio cidade'],
      RD_SFM: ['sfm', 'soico fm'],
      RD_PAX: ['radio pax'],
      RD_ENCONTRO: ['radio encontro'],
      RD_MARIA: ['radio maria'],
      IMP_OPAIS: ['o pais'],
      IMP_NOTICIAS: ['jornal noticias'],
      IMP_CARTA: ['carta de mocambique'],
      IMP_SAVANA: ['savana'],
      IMP_MEDIAFAX: ['mediafax'],
      TV_TIM: ['canal tim'],
      TV_ECOTV: ['eco tv', 'ecotv']
    };
    return (aliases[c.canal_id] || []).some((al) => {
      const rx = new RegExp(`(?:^|[^a-z0-9])${escapeRegex(al)}(?:$|[^a-z0-9])`);
      return rx.test(norm);
    });
  });

  // Se o utilizador perguntou especificamente por canais nomeados (ex: "Miramar vs Sucesso", "dados do YouTube")
  if (specificMatches.length > 0 && !/qual\s+(e\s+)?o\s+canal\s+mais\s+consumido/.test(norm)) {
    return specificMatches.slice(0, 5).map(formatChannelLine).join('\n\n');
  }

  // 2. Perguntas sobre os MENOS consumidos / últimos do ranking
  if (norm.includes('menos consumid') || norm.includes('menor alcance') || norm.includes('menos vist') || norm.includes('menos ouvid') || norm.includes('ultimos')) {
    const bottom = canaisRanking.slice(-6);
    return (
      `**Canais de menor alcance bruto nacional (posições #${bottom[0].rank} a #${bottom[bottom.length - 1].rank} de ${canaisRanking.length}):**\n` +
      `- **#33 X (Twitter)** (*150 mil contas*), **#34 Eco TV** (*temática ambiental*) e **#35 Diário Mediafax** (*fechado por assinatura corporativa*);\n` +
      bottom
        .slice(-4)
        .map((c) => `- **#${c.rank} ${c.nome}** (*${c.provincia}*): ${c.porque_consumido}`)
        .join('\n')
    );
  }

  // 3. Perguntas sobre TELEVISÃO mais consumida / mais vista
  if (/\b(tv|tvs|televisao|televisoes|televisivo)\b/.test(norm)) {
    const tvs = canaisRanking.filter((c) => c.tipo === 'Televisão');
    return (
      `**Canais de Televisão mais consumidos em Moçambique (do 1.º ao ${tvs.length}.º de TV):**\n` +
      tvs.map((c, idx) => `${idx + 1}. **${c.nome}** (*#${c.rank} no ranking geral*): ${c.metrica_consumo} — ${c.porque_consumido}`).join('\n')
    );
  }

  // 4. Perguntas sobre RÁDIO mais ouvida / consumida
  if (/\b(radio|radios|emissora|emissoras|fm)\b/.test(norm)) {
    const radios = canaisRanking.filter((c) => c.tipo === 'Rádio');
    return (
      `**Estações de Rádio mais consumidas em Moçambique (Top 7 de ${radios.length} estações registadas):**\n` +
      radios
        .slice(0, 7)
        .map((c, idx) => `${idx + 1}. **${c.nome}** (*#${c.rank} geral · ${c.natureza}*): ${c.metrica_consumo} — ${c.porque_consumido}`)
        .join('\n')
    );
  }

  // 5. Perguntas sobre PLATAFORMAS DIGITAIS / REDES SOCIAIS / INSCRITOS / VISUALIZAÇÕES
  if (/\b(digital|digitais|rede social|redes sociais|app|apps|inscritos|subscritores|visualizacoes|views)\b/.test(norm)) {
    if (norm.includes('inscritos') || norm.includes('visualizacoes') || norm.includes('views')) {
      return (
        '**Canais específicos líderes em inscritos, contas e visualizações digitais em Moçambique:**\n' +
        '- **WhatsApp (#2 geral):** App n.º 1 no universo de 12,3M adultos semanais graças aos pacotes móveis *zero-rating*.\n' +
        '- **Facebook (#4 geral):** **4,10 milhões de contas** e **74,7%** de todo o tráfego web social.\n' +
        '- **TikTok (#7 geral):** **3,70 milhões de contas adultas (18+)** em vídeo curto.\n' +
        '- **TV Miramar (#3 geral):** Maior canal de TV moçambicano no YouTube com **1,25 milhão de inscritos** (+149 mil na Miramar News).\n' +
        '- **TV Sucesso (#8 geral):** Líder de TV em visualizações no YouTube com **+101 milhões de visualizações** e **566 mil inscritos**.\n' +
        '- **YouTube (#9 geral):** **2.ª maior plataforma web** (8,45% do tráfego social/vídeo), seguida no digital por **LinkedIn** (880 mil), **Instagram** (729 mil), **Messenger** (368 mil) e **X** (150 mil).'
      );
    }
    const digs = canaisRanking.filter((c) => c.tipo === 'Plataforma Digital');
    return (
      `**Plataformas Digitais específicas mais consumidas em Moçambique (1.ª à ${digs.length}.ª):**\n` +
      digs.map((c, idx) => `${idx + 1}. **${c.nome}** (*#${c.rank} geral*): ${c.metrica_consumo} — ${c.porque_consumido}`).join('\n')
    );
  }

  // 6. Perguntas sobre JORNAIS / IMPRENSA
  if (/\b(jornal|jornais|imprensa)\b/.test(norm)) {
    const imp = canaisRanking.filter((c) => c.tipo === 'Imprensa');
    return (
      `**Jornais específicos mais consumidos em Moçambique (1.º ao ${imp.length}.º):**\n` +
      imp.map((c, idx) => `${idx + 1}. **${c.nome}** (*#${c.rank} geral*): ${c.metrica_consumo} — ${c.porque_consumido}`).join('\n')
    );
  }

  // 7. Operadoras ou Grupos
  if (/\b(operadora|operadoras|dstv|gotv|zap|tvcabo|startimes|tmt|tdt)\b/.test(norm)) {
    return (
      `**Operadoras de Distribuição Televisiva (${operadorasDocs.length}):**\n` +
      operadorasDocs.map((o) => `- **${o.nome_comercial}** (*${o.tecnologia}*): ${o.cobertura}.`).join('\n')
    );
  }

  if (/\b(grupo|grupos)\b/.test(norm) && relacoes?.gruposResumo) {
    return (
      '**Principais Grupos de Comunicação e seus canais específicos:**\n' +
      relacoes.gruposResumo
        .slice(0, 6)
        .map((g) => `- **${g.nome_comercial}** (*${g.natureza}*): ${g.total_tv} TV, ${g.total_radio} Rádio, ${g.total_imprensa} Imprensa.`)
        .join('\n')
    );
  }

  // 8. Lista completa de todos os canais (1.º ao 42.º) quando solicitado
  if (norm.includes('todos os canais') || norm.includes('lista completa') || norm.includes('42 canais') || norm.includes('ranking completo')) {
    return (
      `**Lista completa dos ${canaisRanking.length} canais de comunicação de Moçambique (do 1.º mais consumido ao ${canaisRanking.length}.º menos consumido):**\n` +
      canaisRanking.map((c) => `${c.rank}. **${c.nome}** (*${c.tipo}*): ${c.metrica_consumo}`).join('\n')
    );
  }

  // 9. RESPOSTA PADRÃO PARA "QUAL É O CANAL MAIS CONSUMIDO?" -> SEMPRE CANAIS ESPECÍFICOS + PORQUÊ!
  const top9 = canaisRanking.slice(0, 9);
  return (
    `**Os canais de comunicação específicos mais consumidos em Moçambique (Top 9 de ${canaisRanking.length} registados):**\n` +
    top9.map((c) => `${c.rank}. **${c.nome}** (*${c.tipo}*): ${c.metrica_consumo} — *Porquê:* ${c.porque_consumido}`).join('\n')
  );
}

async function askSystemAssistant({
  message,
  mode = 'Auto',
  history = [],
  canaisRanking = [],
  organizacoesDocs = [],
  operadorasDocs = [],
  relacoes = null
}) {
  const userText = String(message || '').trim();
  if (!userText) {
    return {
      reply: 'Pergunte qual o canal mais consumido (ex.: TV Miramar, Rádio Moçambique, WhatsApp, YouTube) ou compare canais específicos.',
      model: 'gpt-oss-20b',
      inScope: false
    };
  }

  if (!isQuestionInSystemScope(userText, history)) {
    return {
      reply: REFUSAL_MESSAGE,
      model: 'gpt-oss-20b',
      inScope: false
    };
  }

  const llm = getLLMConfig();
  const systemPrompt = buildSystemPrompt({
    canaisRanking,
    organizacoesDocs,
    operadorasDocs
  });

  const sanitizedHistory = Array.isArray(history)
    ? history
        .slice(-6)
        .filter((m) => (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
        .map((m) => ({ role: m.role, content: m.content.slice(0, 1200) }))
    : [];

  if (llm.isConfigured) {
    try {
      const headers = { 'Content-Type': 'application/json' };
      if (llm.apiKey) headers.Authorization = `Bearer ${llm.apiKey}`;

      const styleRule =
        mode === 'Rápido'
          ? '\nMODO RÁPIDO: Lista os canais específicos pelo nome e o motivo em 1 frase curta cada.'
          : mode === 'Detalhado'
          ? '\nMODO DETALHADO: Lista os canais específicos pelo nome, posição no ranking, métricas exatas, fonte e explicação detalhada.'
          : '';

      const resp = await fetch(llm.apiUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model: llm.model,
          temperature: 0.1,
          max_tokens: mode === 'Rápido' ? 350 : 800,
          messages: [
            { role: 'system', content: systemPrompt + styleRule },
            ...sanitizedHistory,
            { role: 'user', content: userText }
          ]
        }),
        signal: AbortSignal.timeout(20000)
      });

      if (resp.ok) {
        const data = await resp.json();
        const answer = data?.choices?.[0]?.message?.content?.trim();
        if (answer) {
          return { reply: answer, model: llm.model, provider: llm.provider, inScope: true };
        }
      }
    } catch (err) {
      console.warn(`[gpt-oss-20b] Provider '${llm.provider}':`, err.message);
    }
  }

  return {
    reply: buildSpecificChannelAnswer({
      question: userText,
      canaisRanking,
      operadorasDocs,
      relacoes
    }),
    model: llm.model,
    provider: 'local-rag',
    inScope: true
  };
}

module.exports = {
  askSystemAssistant,
  getLLMConfig,
  isQuestionInSystemScope,
  REFUSAL_MESSAGE
};
