# MozMedia Pulse · Best Channels Moz

Observatório analítico, página inicial moderna e base de dados limpa sobre os **canais e meios de comunicação mais consumidos em Moçambique**, integrado ao **MongoDB Atlas (`bestchaneldb`)** e com suporte estático completo para **GitHub Pages**.

## Funcionalidades Principais

- **Página Inicial Moderna & Branding Próprio (*MozMedia Pulse*):** Identidade visual exclusiva com ícones vetoriais SVG, modo claro/escuro e design totalmente responsivo (desktop, tablet e menu *drawer* mobile).
- **Dashboard Analítica Multimeios:** Gráficos interativos (Chart.js) isolados metodologicamente por estudo e população de referência (*CS Research 2026*, *INE IOF 2022*, *Afrobarometer R9*, *DataReportal 2026*, *StatCounter 2026*, *Ipsos & Kantar-GeoPoll*).
- **Catálogo de 19 Canais & Explorador de 45 Indicadores Auditados:** Pesquisa em tempo real, filtros combinados e exportação direta para `.CSV` (UTF-8 com BOM para Excel).
- **Integração Híbrida MongoDB Atlas + Fallback Estático:** Consome em tempo real as coleções `meios_comunicacao_metricas` e `catalogo_canais` via API Node.js (`/api/metricas` e `/api/canais`), mantendo funcionamento autónomo via CSV quando hospedado estaticamente.

## Estrutura do Projeto

| Ficheiro | Descrição |
| :--- | :--- |
| `index.html` | Página inicial + Dashboard Analítica + Catálogo + Base Auditada (SPA responsiva) |
| `css/styles.css` | Design system responsivo, tokens da marca e suporte a modo claro/escuro |
| `js/app.js` | Motor de gráficos, navegação responsiva, consumo da API MongoDB e parser CSV |
| `js/data.js` | Módulo sincronizado com os CSVs para funcionamento direto offline (`file://`) |
| `server.js` | Servidor HTTP + API REST Node.js ligado ao MongoDB Atlas |
| `config/mongodb.js` | Carregamento seguro e validação das variáveis de ambiente (`.env`) |
| `scripts/seed-mongodb.js` | Script de importação e indexação dos CSVs no MongoDB Atlas |
| `dataset_meios_comunicacao_mocambique_limpo.csv` | Base quantitativa principal (`45 registos × 17 colunas`) |
| `catalogo_canais_mocambique_classificacao.csv` | Catálogo classificado (`19 canais × 13 colunas`) |
| `.env.example` | Modelo seguro de variáveis de ambiente para configuração local |

## Como Executar com MongoDB Atlas

1. Copie `.env.example` para `.env` e preencha as credenciais do seu cluster MongoDB Atlas.
2. Instale as dependências e popule a base (caso necessário):
   ```bash
   npm install
   npm run seed
   ```
3. Inicie o servidor local com a API MongoDB ativa:
   ```bash
   npm start
   ```
4. Abra **http://localhost:3000** no navegador.
