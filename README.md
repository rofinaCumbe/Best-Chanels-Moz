# Best Channels Moz — Observatório de Media & Consumo Digital em Moçambique

Dashboard interativa e base de dados limpa sobre os **canais e meios de comunicação mais consumidos em Moçambique**, construída exclusivamente com indicadores verificados e auditados, respeitando a separação metodológica entre inquéritos populacionais, estatísticas oficiais domiciliares e métricas de plataformas digitais.

## Estrutura do Projeto

| Ficheiro | Descrição |
| :--- | :--- |
| `index.html` | Dashboard web moderna (5 secções analíticas, modo claro/escuro, filtros dinâmicos e exportação CSV) |
| `css/styles.css` | Sistema visual responsivo com suporte a tema claro e escuro |
| `js/app.js` | Motor de visualização (Chart.js), parser CSV RFC-4180 e filtros interativos |
| `js/data.js` | Módulo sincronizado a partir dos CSVs para funcionamento direto mesmo via `file://` |
| `dataset_meios_comunicacao_mocambique_limpo.csv` | **Base quantitativa principal (45 registos × 17 colunas)** em formato *tidy* |
| `catalogo_canais_mocambique_classificacao.csv` | **Catálogo classificado (19 canais e plataformas × 13 colunas)** |
| `LEIAME_dicionario_dados.md` | Dicionário de dados e guia metodológico para análise em Excel / Power BI / Python |

## Fontes de Dados Incluídas

1. **CS Research — *Mozambique Media Compass* (2026):** Penetração semanal (7 dias), audiência projetada em pessoas, perfis híbridos e taxas de atenção publicitária (`n = 2.964`; universo adulto 15+ de `18,6 milhões`).
2. **INE — *Inquérito sobre Orçamento Familiar (IOF 2022)*:** Posse oficial de telemóvel (`55,6%`), televisor (`22,5%`), antena de TV (`14,3%`), rádio físico (`13,2%`) e aparelhagem sonora (`9,5%`) nos agregados familiares.
3. **Afrobarometer — *Mozambique Round 9* (2022/2024):** Consumo regular de notícias a nível nacional urbano e rural (`53%` Rádio, `44%` TV, `26%` Redes Sociais, `25%` Internet, `15%` Jornais).
4. **DataReportal / Kepios — *Digital 2026: Mozambique*:** Conexões móveis GSMA (`19,1M`), utilizadores de Internet ITU (`7,12M`) e alcance publicitário reportado para `Facebook` (`4,10M`), `TikTok 18+` (`3,70M`), `LinkedIn` (`880k`), `Instagram` (`729k`), `Messenger` (`368k`) e `X` (`150k`).
5. **StatCounter Global Stats (2026):** Quota de tráfego web social e vídeo (`Facebook 74,7%`, `YouTube 8,45%`, `Pinterest 4,23%`).
6. **Ipsos Moçambique & Kantar-GeoPoll:** Quotas auditadas de *share* televisivo (`TV Miramar`, `STV`, `TVM1`).

## Como Executar Localmente

Basta abrir `index.html` diretamente em qualquer navegador moderno, ou servir a pasta com um servidor HTTP local:

```bash
python -m http.server 8080
```
