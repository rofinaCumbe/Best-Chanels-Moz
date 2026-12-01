# Dados Limpos: Canais de Comunicação Mais Consumidos em Moçambique

Esta pasta foi organizada para análise estatística e estratégica (Excel, Power BI, Python ou R), separando **métricas quantitativas auditadas** do **catálogo descritivo de canais** para evitar somas inválidas ou estimativas sem base oficial.

---

## 1. Ficheiros Principais para Análise

### A. `dataset_meios_comunicacao_mocambique_limpo.csv` (45 registos quantitativos)
Base de dados em formato *tidy* (uma métrica por linha), contendo exclusivamente valores publicados por entidades oficiais e estudos independentes:
* **CS Research – Mozambique Media Compass (2026):** Penetração semanal (7 dias), alcance estimado em pessoas, segmentos híbridos e taxas de atenção publicitária (`n = 2.964`, população 15+ de `18,6 milhões`).
* **Afrobarometer – Round 9 (2022/2024):** Consumo regular de notícias a nível nacional (urbano e rural).
* **INE – Inquérito sobre Orçamento Familiar (IOF 2022):** Posse domiciliar oficial de telemóvel, televisor, antena e rádio.
* **DataReportal / Kepios – Digital 2026: Mozambique:** Ligações móveis (GSMA), utilizadores de Internet (ITU) e alcance potencial de anúncios por plataforma (`Facebook`, `TikTok`, `LinkedIn`, `Instagram`, `Messenger`, `X`).
* **StatCounter Global Stats (2026):** Quota de tráfego web social/vídeo (incluindo `YouTube` e `Pinterest`).
* **Ipsos Moçambique & Kantar-GeoPoll:** Quotas históricas/urbanas auditadas de *share* televisivo (`TV Miramar`, `STV`, `TVM`).

#### Regra de ouro para filtrar no Excel / Power BI / Python:
Filtre sempre primeiro pela coluna **`dimensao_analise`** (e `fonte`) antes de criar gráficos ou rankings:
1. `Penetração / Alcance (%)` — para comparar o alcance percentual dos meios dentro do mesmo estudo.
2. `Volume de Audiência (Pessoas)` — para volumes populacionais projetados.
3. `Alcance Digital de Plataforma (Contas)` — para comparar redes sociais entre si (`Facebook`, `TikTok`, `LinkedIn`, `Instagram`, `Messenger`, `X`).
4. `Consumo Regular de Notícias (%)` — para dieta informativa nacional (Afrobarometer).
5. `Atenção Publicitária (%)` — para eficácia de publicidade (nunca somar com penetração).
6. `Posse Domiciliar de TIC (%)` — para infraestrutura nos lares (INE).
7. `Quota de Tráfego / Audiência (%)` — para *share* entre canais de TV ou tráfego web.

---

### B. `catalogo_canais_mocambique_classificacao.csv` (19 canais e plataformas)
Tabela dimensão / catálogo que classifica os principais órgãos e plataformas específicas consumidas em Moçambique (*Rádio Moçambique*, *WhatsApp*, *TV Miramar*, *TVM*, *STV*, *TV Sucesso*, *Rádios Comunitárias FORCOM*, *Facebook*, *TikTok*, *YouTube*, *Rádio Cidade*, *SFM*, *LinkedIn*, *Instagram*, *Messenger*, *O País*, *Jornal Notícias*, *Carta de Moçambique*, *X*).
* Relaciona-se diretamente com o dataset quantitativo através da chave **`macro_categoria`**.

---

## 2. Limpeza e Correções Efetuadas
1. **Padronização de idioma e datas:** Corrigida a inconsistência inglês/português em `periodo_dados` e separadas as colunas numéricas `ano_relatorio` e `ano_dados`.
2. **Normalização de categorias:** Unificadas categorias duplicadas (`Rede social` vs. `Redes sociais`, `Televisão (conjunto do meio)` vs. `Televisão`) através das novas colunas `nivel_agregacao` e `macro_categoria`.
3. **Preenchimento de lacunas:** Adicionados dados oficiais em falta de posse domiciliar (INE IOF 2022), base total de Internet e conexões móveis, `X (Twitter)`, `YouTube` (StatCounter), segmentos híbridos (CS Research) e *share* televisivo por estação (Ipsos/GeoPoll).
4. **Tipagem numérica e codificação:** Inteiros limpos sem `.0` desnecessário em contagens de pessoas/contas e codificação **UTF-8 com BOM** para abertura direta no Microsoft Excel sem erros de acentuação.
