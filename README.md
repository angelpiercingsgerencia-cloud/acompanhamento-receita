# Painel de Vendas · Angel Piercing

Painel de acompanhamento de vendas ligado direto à API do Tiny (Olist ERP).

## O que tem no painel
- Período: Hoje, Ontem, 7, 15 e 30 dias, Este mês, Mês anterior ou datas personalizadas
- Comparação com o período anterior, o mesmo período do mês anterior ou do ano anterior
- Filtros por canal (Loja Integrada, Atacado, Alto Atacado), vendedor e situação do pedido
- Faturamento, pedidos, ticket médio, média por dia e projeção do mês
- Gráfico dia a dia (receita, pedidos ou ticket) contra a comparação
- Ciclo do mês: acumulado até os dias 5, 10, 15, 20 e 25, mês a mês
- Grade dia a dia (como a planilha), com fim de semana em amarelo e dias abaixo do mês anterior em vermelho
- Altas, quedas e alertas (dias abaixo de 60% da média das 4 semanas anteriores)
- Vendedores com pedidos automáticos (e-commerce) e comissão de 5%
- Botão para baixar o CSV dos pedidos do período

## Arquivos
- `index.html` – o painel
- `api/vendas.js` – busca os pedidos de um mês no Tiny
- `vercel.json` – dá até 60 segundos para a busca de cada mês

## Como publicar (GitHub + Vercel)
1. Crie um repositório novo no GitHub (ex.: `painel-vendas`).
2. Envie `index.html`, `vercel.json` e `README.md` com "Add file > Upload files".
3. Para a pasta `api`: "Add file > Create new file", digite `api/vendas.js` no nome
   (a barra cria a pasta) e cole o conteúdo do arquivo.
4. Na Vercel: "Add New > Project", escolha o repositório e clique em Deploy
   (Framework: Other, sem comando de build).
5. Em Settings > Environment Variables, crie:
   - `TINY_TOKEN` = token da API do Tiny (Tiny > Configurações > Token da API)
   - `PAINEL_SENHA` = uma senha para abrir o painel
6. Faça um Redeploy. Pronto.

Sem o `TINY_TOKEN`, o painel abre em modo demonstração.

## Regras que dá para ajustar (topo do `<script>` no index.html)
- `comissaoAuto`: percentual de comissão sobre pedidos automáticos
- `altoAtacado`: nomes de vendedor que contam como Alto Atacado
- Canal Loja Integrada = pedido com número de e-commerce; Atacado = o restante

## Velocidade
A primeira abertura busca cerca de 8 meses no Tiny e pode levar alguns minutos.
Depois disso, a Vercel guarda cada mês (5 min para o mês atual, 1 h para o anterior,
12 h para os antigos) e o navegador guarda os meses fechados por 24 h.
