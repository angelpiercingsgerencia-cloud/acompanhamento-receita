// Painel de Vendas - Angel Piercing
// Busca os pedidos de um mês inteiro na API do Tiny (Olist ERP) e devolve
// uma lista compacta para o painel. Uso: /api/vendas?mes=2026-11
//
// Variáveis de ambiente (Vercel > Settings > Environment Variables):
//   TINY_TOKEN    -> token da API do Tiny (obrigatório)
//   PAINEL_SENHA  -> senha para abrir os dados no painel (recomendado)

const crypto = require('crypto');
const TINY_URL = 'https://api.tiny.com.br/api2/pedidos.pesquisa.php';
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

function ultimoDia(ano, mes) {
  return new Date(Date.UTC(ano, mes, 0)).getUTCDate();
}

function brParaIso(data) {
  // "04/11/2026" -> "2026-11-04"
  const [d, m, a] = String(data || '').split('/');
  return a && m && d ? `${a}-${m.padStart(2, '0')}-${d.padStart(2, '0')}` : null;
}

function numero(v) {
  if (typeof v === 'number') return v;
  const s = String(v || '0').trim();
  // A API costuma mandar "1234.56"; se vier "1.234,56", converte também
  if (s.includes(',')) return Number(s.replace(/\./g, '').replace(',', '.')) || 0;
  return Number(s) || 0;
}

async function buscarPagina(token, dataInicial, dataFinal, pagina, inicio) {
  const corpo = new URLSearchParams({
    token,
    formato: 'json',
    dataInicial,
    dataFinal,
    pagina: String(pagina),
  });

  for (let tentativa = 1; tentativa <= 6; tentativa++) {
    const resp = await fetch(TINY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: corpo.toString(),
    });
    const json = await resp.json().catch(() => null);
    const ret = json && json.retorno;
    if (!ret) throw new Error(`Resposta inválida do Tiny (HTTP ${resp.status})`);

    if (ret.status === 'OK') return ret;

    const codigo = String(ret.codigo_erro || '');
    const msg = (ret.erros && ret.erros[0] && ret.erros[0].erro) || 'erro desconhecido';

    // Sem pedidos no período
    if (codigo === '20' || /não retornou registros/i.test(msg)) {
      return { pedidos: [], numero_paginas: 1 };
    }
    // Limite de acessos por minuto: espera e tenta de novo
    if ((codigo === '6' || /bloquead|excedido/i.test(msg)) && Date.now() - inicio < 45000) {
      await espera(4000 * tentativa);
      continue;
    }
    throw new Error(`Tiny: ${msg}`);
  }
  throw new Error('Tiny: limite de acessos excedido, tente de novo em 1 minuto');
}

module.exports = async (req, res) => {
  // A senha vai como hash no endereço (?k=...), assim o cache da Vercel
  // nunca entrega dados para quem não tem a senha
  const senha = process.env.PAINEL_SENHA;
  const hash = senha ? crypto.createHash('sha256').update(senha).digest('hex') : '';
  if (senha && String((req.query && req.query.k) || '') !== hash) {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(401).json({ erro: 'senha' });
  }

  const token = process.env.TINY_TOKEN;
  if (!token) {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(503).json({ erro: 'TINY_TOKEN não configurado', demo: true });
  }

  const mes = String((req.query && req.query.mes) || '');
  const m = mes.match(/^(\d{4})-(\d{2})$/);
  if (!m) return res.status(400).json({ erro: 'Use ?mes=AAAA-MM' });

  const ano = Number(m[1]);
  const mesNum = Number(m[2]);
  const agora = new Date(Date.now() - 3 * 3600 * 1000); // horário de Brasília
  const mesAtual = agora.getUTCFullYear() * 100 + agora.getUTCMonth() + 1;
  const pedidoMes = ano * 100 + mesNum;
  if (pedidoMes > mesAtual) return res.status(200).json({ mes, pedidos: [] });

  const dataInicial = `01/${m[2]}/${ano}`;
  const dataFinal = `${String(ultimoDia(ano, mesNum)).padStart(2, '0')}/${m[2]}/${ano}`;

  try {
    const inicio = Date.now();
    const pedidos = [];
    let pagina = 1;
    let total = 1;
    do {
      const ret = await buscarPagina(token, dataInicial, dataFinal, pagina, inicio);
      total = Number(ret.numero_paginas || 1);
      for (const item of ret.pedidos || []) {
        const p = item.pedido || item;
        pedidos.push({
          id: p.id,
          n: p.numero,
          d: brParaIso(p.data_pedido),
          v: Math.round(numero(p.valor) * 100) / 100,
          s: p.situacao || '',
          vd: p.nome_vendedor || '',
          ec: p.numero_ecommerce ? 1 : 0,
        });
      }
      pagina++;
      if (pagina <= total) await espera(300);
    } while (pagina <= total);

    // Mês atual atualiza a cada 5 min; mês passado a cada 1 h; meses antigos 12 h
    let cache = 'public, s-maxage=43200, stale-while-revalidate=86400';
    if (pedidoMes === mesAtual) cache = 'public, s-maxage=300, stale-while-revalidate=600';
    else if (pedidoMes === mesAtual - 1 || (mesAtual % 100 === 1 && pedidoMes === mesAtual - 89)) {
      cache = 'public, s-maxage=3600, stale-while-revalidate=7200';
    }
    res.setHeader('Cache-Control', cache);
    return res.status(200).json({ mes, atualizado: new Date().toISOString(), pedidos });
  } catch (e) {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(502).json({ erro: e.message || String(e) });
  }
};
