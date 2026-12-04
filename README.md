# SmartPantry & Market

Sistema inteligente de lista de compras, histórico de preços e orçamento doméstico.
**Offline-first**: todos os dados ficam no seu dispositivo (IndexedDB, com fallback para LocalStorage) e o app funciona dentro do supermercado sem internet.

Stack: React 18 · Vite 5 · Tailwind CSS 3 · Lucide Icons · Recharts.

## Instalação e execução

```bash
npm install
npm run dev        # desenvolvimento em http://localhost:5173
npm run build      # build de produção em dist/
npm run preview    # serve o build de produção localmente
```

Requer Node.js 18 ou superior.

## Dados de exemplo

Na primeira abertura (banco local vazio) o sistema carrega automaticamente:

- 25 produtos em 7 categorias;
- histórico de preços de ~3 meses em 3 supermercados (Shoprite, Spar, Choppies);
- 6 compras arquivadas (alimentam os gráficos dos últimos 6 meses);
- uma lista ativa parcial, com itens já no carrinho e outros pendentes.

Em **Configurações → Dados de exemplo** você pode **Limpar dados de exemplo** (mantém o que você cadastrou) ou **Restaurar padrão**.

## Funcionalidades

### Painel financeiro
- Cards: orçamento mensal, total estimado da lista, total já gasto e saldo restante.
- Barra de orçamento com cores: verde (< 75%), amarelo (75–95%) e vermelho (> 95%). A barra mostra a projeção do mês (gasto + itens pendentes estimados).
- Gráficos: gastos dos últimos 6 meses e distribuição por categoria.
- **Inflação pessoal**: preço médio dos últimos 30 dias vs. os 30 dias anteriores, produto a produto.

### Catálogo
- Nome, categoria, unidade (`un`, `kg`, `g`, `L`, `ml`, `pct`), marca preferida, estoque mínimo e frequência média de compra.
- Histórico cronológico de preços (data, preço unitário, supermercado) com gráfico.
- Termômetro de variação (Baixou / Estável / Subiu +X%) e destaque do supermercado com menor preço.
- Botão **Adicionar à Lista do Mês** com o último preço registrado.

### Lista de compras e Modo Supermercado
- Agrupada por categoria, com filtros (Todos / Pendentes / No carrinho) e busca.
- Ao marcar um item, abre uma confirmação inline: confirme o preço estimado ou digite o preço real e escolha o supermercado.
- Rodapé fixo com o total real gasto, recalculado na hora.
- **Finalizar compra**: grava os preços pagos no histórico de cada produto, atualiza a data da última compra, arquiva a compra e mantém na lista os itens que ficaram pendentes.

### Inteligência
- **Sugestão inteligente**: usa a data da última compra e a frequência de consumo para sugerir o que provavelmente acabou.
- **Importador de recibo/lista**: cole linhas como `Arroz 5kg - 24.90` ou `Leite Integral 12x 4.50`. O parser extrai nome, quantidade e preço, vincula a produtos existentes ou cria novos, e você revisa tudo antes de importar. O preço é tratado como preço unitário.
- **Despensa**: nível Cheio / Acabando / Acabou (estimado pela frequência ou definido por você). "Acabou" envia o item direto para a lista.

### Configurações e portabilidade
- Moeda global: Metical (MT), Real (R$), Dólar ($) e Euro (€).
- Backup completo em JSON (exportar e importar), relatório de gastos em CSV (abre no Excel) e impressão / PDF da lista.
- Modo claro e escuro; navegação inferior no celular e barra lateral no desktop.

## Estrutura

```
src/
  main.jsx, App.jsx, index.css
  data/seedData.js            dados de exemplo
  context/StoreContext.jsx    estado global, ações e persistência
  utils/
    formatters.js             moeda, datas, categorias, CSV
    finance.js                totais, séries, inflação, estatística de preços
    smartParser.js            parser de recibos, previsão e despensa
    storage.js                IndexedDB com fallback para LocalStorage
  components/
    Navbar, Dashboard, ActiveList, Catalog, Pantry,
    SmartImportModal, ProductModal, SettingsModal, SuggestModal, ui
```

## Preparado para um backend futuro

Toda a leitura e escrita passa por `StoreContext.jsx` (ações) e `utils/storage.js` (persistência).
Para conectar uma API, troque as funções `loadState` / `saveState` ou chame sua API dentro das ações do contexto; os componentes não precisam mudar.
