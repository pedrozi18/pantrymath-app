// Fases 3, 4 e 5 — CRUD da despensa, algoritmo PantryMath, compras,
// alertas, lista de compras, estatísticas mensais e exportação JSON.

const express = require('express');

const { executar, obter, todos, transacao } = require('./database');
const { autenticar } = require('./auth');
const {
  MILSEGUNDOS_POR_DIA,
  falhar,
  textoObrigatorio,
  numero,
  dataOpcional,
  inteiroPositivo,
  arredondar,
  agoraISO,
  diasEntre,
} = require('./auxiliares');

const router = express.Router();
router.use(autenticar);

const SELECT_PRODUTO = `
  SELECT p.*, c.nome AS categoria
  FROM produtos p
  JOIN categorias c ON c.id = p.id_categoria
  WHERE p.id_utilizador = ?
`;

const ORDENACOES = {
  validade: 'p.data_validade IS NULL, DATE(p.data_validade) ASC, p.id ASC',
  nome: 'p.nome COLLATE NOCASE ASC, p.id ASC',
  quantidade: 'p.quantidade_atual ASC, p.id ASC',
  consumo: 'p.taxa_consumo_diario DESC, p.id ASC',
};

function enriquecerProduto(produto) {
  const quantidade = Number(produto.quantidade_atual) || 0;
  const taxa = Number(produto.taxa_consumo_diario) || 0;
  const dias = taxa > 0 ? arredondar(quantidade / taxa, 2) : null;

  return {
    ...produto,
    quantidade_atual: arredondar(quantidade, 4),
    custo_unitario: arredondar(produto.custo_unitario, 2),
    taxa_consumo_diario: arredondar(taxa, 4),
    dias_para_esgotar: dias,
    data_previsao_fim: dias === null ? null : new Date(Date.now() + dias * MILSEGUNDOS_POR_DIA).toISOString(),
    esgotado: quantidade <= 0,
  };
}

async function resolverCategoria(valor) {
  if (valor === undefined || valor === null || valor === '') {
    throw falhar('Indique "id_categoria" ou "categoria".');
  }

  let categoria;
  if (/^\d+$/.test(String(valor).trim())) {
    categoria = await obter('SELECT id, nome FROM categorias WHERE id = ?', [Number(valor)]);
  } else {
    const nome = textoObrigatorio(valor, 'categoria', 120);
    categoria = await obter('SELECT id, nome FROM categorias WHERE LOWER(nome) = LOWER(?)', [nome]);
  }

  if (!categoria) {
    throw falhar('Categoria não encontrada. Veja as categorias em GET /categorias.');
  }
  return categoria;
}

async function listarProdutos(idUtilizador, { categoria, ordenar } = {}) {
  let sql = SELECT_PRODUTO;
  const parametros = [idUtilizador];

  if (categoria !== undefined && categoria !== '') {
    if (/^\d+$/.test(String(categoria).trim())) {
      sql += ' AND p.id_categoria = ?';
      parametros.push(Number(categoria));
    } else {
      sql += ' AND LOWER(c.nome) = LOWER(?)';
      parametros.push(String(categoria).trim());
    }
  }

  sql += ` ORDER BY ${ORDENACOES[ordenar] || ORDENACOES.validade}`;
  return todos(sql, parametros);
}

router.get('/categorias', async (req, res, next) => {
  try {
    const categorias = await todos('SELECT id, nome FROM categorias ORDER BY nome COLLATE NOCASE');
    res.json(categorias);
  } catch (erro) {
    next(erro);
  }
});

// Listar produtos do utilizador
router.get('/produtos', async (req, res, next) => {
  try {
    const ordenar = req.query.ordenar || 'validade';
    if (!ORDENACOES[ordenar]) {
      throw falhar(`Ordenação inválida. Use: ${Object.keys(ORDENACOES).join(', ')}.`);
    }

    const produtos = await listarProdutos(req.utilizador.id, {
      categoria: req.query.categoria,
      ordenar,
    });

    res.json({
      total: produtos.length,
      produtos: produtos.map(enriquecerProduto),
    });
  } catch (erro) {
    next(erro);
  }
});

// Adicionar produto individual
router.post('/produtos', async (req, res, next) => {
  try {
    const nome = textoObrigatorio(req.body?.nome, 'nome', 150);
    const categoria = await resolverCategoria(req.body?.id_categoria ?? req.body?.categoria);
    const quantidade = numero(req.body?.quantidade_atual, 'quantidade_atual', { obrigatorio: false }) ?? 0;
    const unidade = req.body?.unidade_medida === undefined || req.body?.unidade_medida === null || req.body?.unidade_medida === ''
      ? 'Un'
      : textoObrigatorio(req.body.unidade_medida, 'unidade_medida', 30);
    const custo = numero(req.body?.custo_unitario, 'custo_unitario', { obrigatorio: false }) ?? 0;
    const validade = dataOpcional(req.body?.data_validade, 'data_validade');
    const taxa = numero(req.body?.taxa_consumo_diario, 'taxa_consumo_diario', { obrigatorio: false }) ?? 0;

    const idProduto = await transacao(async () => {
      const { lastID } = await executar(
        `INSERT INTO produtos
          (id_utilizador, id_categoria, nome, quantidade_atual, unidade_medida,
           custo_unitario, data_validade, taxa_consumo_diario)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [req.utilizador.id, categoria.id, nome, quantidade, unidade, custo, validade, taxa],
      );

      await executar(
        `INSERT INTO historico_movimentos
          (id_produto, quantidade_alterada, tipo_movimento, data_movimento)
         VALUES (?, ?, 'entrada', ?)`,
        [lastID, quantidade, agoraISO()],
      );

      return lastID;
    });

    const produto = await obter(`${SELECT_PRODUTO} AND p.id = ?`, [req.utilizador.id, idProduto]);
    res.status(201).json(enriquecerProduto(produto));
  } catch (erro) {
    next(erro);
  }
});

// Apagar produto
router.delete('/produtos/:id', async (req, res, next) => {
  try {
    const idProduto = inteiroPositivo(req.params.id, 'id');

    const produto = await obter(
      'SELECT id FROM produtos WHERE id = ? AND id_utilizador = ?',
      [idProduto, req.utilizador.id],
    );
    if (!produto) throw falhar('Produto não encontrado.', 404);

    await executar('DELETE FROM produtos WHERE id = ?', [idProduto]);
    res.status(204).end();
  } catch (erro) {
    next(erro);
  }
});

// Repor stock diretamente (botão + na despensa)
router.post('/produtos/:id/repor', async (req, res, next) => {
  try {
    const idProduto = inteiroPositivo(req.params.id, 'id');
    const produto = await obter(
      'SELECT * FROM produtos WHERE id = ? AND id_utilizador = ?',
      [idProduto, req.utilizador.id],
    );
    if (!produto) throw falhar('Produto não encontrado.', 404);

    const adicionar = numero(req.body?.quantidade ?? 1, 'quantidade', { minimo: 0.01 });
    const novaQuantidade = arredondar(Number(produto.quantidade_atual) + adicionar, 4);

    const produtoAtualizado = await transacao(async () => {
      await executar(
        `INSERT INTO historico_movimentos
          (id_produto, quantidade_alterada, tipo_movimento, data_movimento)
         VALUES (?, ?, 'entrada', ?)`,
        [idProduto, adicionar, agoraISO()],
      );

      await executar(
        'UPDATE produtos SET quantidade_atual = ? WHERE id = ?',
        [novaQuantidade, idProduto],
      );

      return obter(`${SELECT_PRODUTO} AND p.id = ?`, [req.utilizador.id, idProduto]);
    });

    res.json({
      mensagem: 'Stock reposto com sucesso.',
      produto: enriquecerProduto(produtoAtualizado),
    });
  } catch (erro) {
    next(erro);
  }
});

// Registar consumo e recalcular taxa diária
router.put('/produtos/:id/consumir', async (req, res, next) => {
  try {
    const idProduto = inteiroPositivo(req.params.id, 'id');
    const produto = await obter(
      'SELECT * FROM produtos WHERE id = ? AND id_utilizador = ?',
      [idProduto, req.utilizador.id],
    );
    if (!produto) throw falhar('Produto não encontrado.', 404);

    const temConsumo = req.body?.quantidade_consumida !== undefined
      && req.body?.quantidade_consumida !== null
      && req.body?.quantidade_consumida !== '';
    const temAtual = req.body?.quantidade_atual !== undefined
      && req.body?.quantidade_atual !== null
      && req.body?.quantidade_atual !== '';

    if (!temConsumo && !temAtual) {
      throw falhar('Envie "quantidade_consumida" ou a nova "quantidade_atual".');
    }

    const quantidadeAnterior = Number(produto.quantidade_atual);
    let consumido;
    let novaQuantidade;

    if (temConsumo) {
      consumido = numero(req.body.quantidade_consumida, 'quantidade_consumida', { obrigatorio: false });
      novaQuantidade = quantidadeAnterior - consumido;
    } else {
      novaQuantidade = numero(req.body.quantidade_atual, 'quantidade_atual', { obrigatorio: false });
      consumido = quantidadeAnterior - novaQuantidade;
    }

    if (temConsumo && temAtual) {
      const declarada = numero(req.body.quantidade_atual, 'quantidade_atual', { obrigatorio: false });
      if (Math.abs(declarada - novaQuantidade) > 0.0001) {
        throw falhar('"quantidade_consumida" e "quantidade_atual" são inconsistentes.');
      }
    }

    if (!(consumido > 0)) {
      throw falhar('A quantidade consumida deve ser maior que zero.', 422);
    }
    if (novaQuantidade < -0.0001) {
      throw falhar('Não é possível consumir mais do que a quantidade em stock.', 422);
    }
    novaQuantidade = Math.max(0, arredondar(novaQuantidade, 4));

    const ultimoMovimento = await obter(
      `SELECT data_movimento FROM historico_movimentos
       WHERE id_produto = ? ORDER BY data_movimento DESC, id DESC LIMIT 1`,
      [idProduto],
    );
    const diasPassados = Math.max(1, diasEntre(ultimoMovimento?.data_movimento || agoraISO()));
    const taxaConsumo = arredondar(consumido / diasPassados, 4);

    const produtoAtualizado = await transacao(async () => {
      await executar(
        `INSERT INTO historico_movimentos
          (id_produto, quantidade_alterada, tipo_movimento, data_movimento)
         VALUES (?, ?, 'consumo', ?)`,
        [idProduto, -consumido, agoraISO()],
      );

      await executar(
        'UPDATE produtos SET quantidade_atual = ?, taxa_consumo_diario = ? WHERE id = ?',
        [novaQuantidade, taxaConsumo, idProduto],
      );

      return obter(`${SELECT_PRODUTO} AND p.id = ?`, [req.utilizador.id, idProduto]);
    });

    const resumo = enriquecerProduto(produtoAtualizado);
    res.json({
      mensagem: 'Consumo registado e taxa de consumo recalculada.',
      produto: resumo,
      consumo: {
        quantidade_anterior: arredondar(quantidadeAnterior, 4),
        quantidade_consumida: arredondar(consumido, 4),
        dias_passados: diasPassados,
        taxa_consumo_diario: taxaConsumo,
        dias_para_esgotar: resumo.dias_para_esgotar,
        data_previsao_fim: resumo.data_previsao_fim,
      },
    });
  } catch (erro) {
    next(erro);
  }
});

// Finalizar carrinho de compras (soma ao stock existente ou cria novo + guarda histórico)
router.post('/compras/finalizar', async (req, res, next) => {
  try {
    const itens = req.body?.itens;
    if (!Array.isArray(itens) || itens.length === 0) {
      throw falhar('O carrinho deve conter pelo menos um item.');
    }

    const itensValidados = [];
    for (const item of itens) {
      const nome = textoObrigatorio(item?.nome, 'nome', 150);
      const categoria = await resolverCategoria(item?.id_categoria ?? item?.categoria ?? 'Mercearia');
      const quantidade = numero(item?.quantidade ?? item?.quantidade_atual, 'quantidade', { minimo: 0.01 });
      const unidade = item?.unidade_medida ? textoObrigatorio(item.unidade_medida, 'unidade_medida', 30) : 'Un';
      const custo = numero(item?.custo_unitario ?? item?.preco ?? 0, 'custo_unitario', { obrigatorio: false }) ?? 0;
      const validade = dataOpcional(item?.data_validade ?? item?.validade, 'data_validade');
      const taxa = numero(item?.taxa_consumo_diario ?? item?.consumoDiario ?? 0.5, 'taxa_consumo_diario', { obrigatorio: false }) ?? 0.5;

      itensValidados.push({ nome, categoria, quantidade, unidade, custo, validade, taxa });
    }

    const resultadoCompra = await transacao(async () => {
      const agora = agoraISO();
      let totalCompra = 0;

      for (const item of itensValidados) {
        totalCompra += item.quantidade * item.custo;

        const existente = await obter(
          'SELECT * FROM produtos WHERE id_utilizador = ? AND LOWER(nome) = LOWER(?)',
          [req.utilizador.id, item.nome],
        );

        let idProduto;
        if (existente) {
          idProduto = existente.id;
          const novaQtd = arredondar(Number(existente.quantidade_atual) + item.quantidade, 4);
          const novoCusto = item.custo > 0 ? item.custo : existente.custo_unitario;
          const novaVal = item.validade || existente.data_validade;

          await executar(
            `UPDATE produtos
             SET quantidade_atual = ?, custo_unitario = ?, data_validade = ?
             WHERE id = ?`,
            [novaQtd, novoCusto, novaVal, idProduto],
          );
        } else {
          const { lastID } = await executar(
            `INSERT INTO produtos
              (id_utilizador, id_categoria, nome, quantidade_atual, unidade_medida,
               custo_unitario, data_validade, taxa_consumo_diario)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              req.utilizador.id,
              item.categoria.id,
              item.nome,
              item.quantidade,
              item.unidade,
              item.custo,
              item.validade,
              item.taxa,
            ],
          );
          idProduto = lastID;
        }

        await executar(
          `INSERT INTO historico_movimentos
            (id_produto, quantidade_alterada, tipo_movimento, data_movimento)
           VALUES (?, ?, 'entrada', ?)`,
          [idProduto, item.quantidade, agora],
        );
      }

      totalCompra = arredondar(totalCompra, 2);
      const resumoTexto = itensValidados.map((i) => i.nome).slice(0, 3).join(', ')
        + (itensValidados.length > 3 ? '...' : '');

      const { lastID: idCompra } = await executar(
        `INSERT INTO compras (id_utilizador, total, num_itens, resumo, data_compra)
         VALUES (?, ?, ?, ?, ?)`,
        [req.utilizador.id, totalCompra, itensValidados.length, resumoTexto, agora],
      );

      return {
        id: idCompra,
        data: agora.split('T')[0],
        total: totalCompra,
        numItens: itensValidados.length,
        resumo: resumoTexto,
      };
    });

    res.status(201).json({
      mensagem: 'Compra finalizada e stock atualizado.',
      compra: resultadoCompra,
    });
  } catch (erro) {
    next(erro);
  }
});

// Listar histórico de compras
router.get('/compras', async (req, res, next) => {
  try {
    const linhas = await todos(
      `SELECT id, total, num_itens AS numItens, resumo, data_compra
       FROM compras
       WHERE id_utilizador = ?
       ORDER BY data_compra DESC, id DESC`,
      [req.utilizador.id],
    );

    const compras = linhas.map((c) => ({
      ...c,
      id: String(c.id),
      total: arredondar(c.total, 2),
      data: c.data_compra.split('T')[0],
    }));

    res.json({ total: compras.length, compras });
  } catch (erro) {
    next(erro);
  }
});

// Alertas
router.get('/alertas', async (req, res, next) => {
  try {
    const produtos = await listarProdutos(req.utilizador.id);
    const agora = Date.now();
    const limiteValidade = agora + 3 * MILSEGUNDOS_POR_DIA;

    const alertas = produtos
      .map(enriquecerProduto)
      .map((produto) => {
        const motivos = [];

        if (produto.data_validade) {
          const validade = new Date(produto.data_validade).getTime();
          if (validade < agora) motivos.push('validade_expirada');
          else if (validade <= limiteValidade) motivos.push('validade_proxima');
        }

        if (produto.quantidade_atual <= 0) motivos.push('sem_stock');
        else if (produto.dias_para_esgotar !== null && produto.dias_para_esgotar < 2) {
          motivos.push('esgotamento_proximo');
        }

        return motivos.length ? { ...produto, motivos } : null;
      })
      .filter(Boolean);

    res.json({ total: alertas.length, alertas });
  } catch (erro) {
    next(erro);
  }
});

// Lista de compras automática
router.get('/lista-compras', async (req, res, next) => {
  try {
    const produtos = await listarProdutos(req.utilizador.id);

    const itens = produtos
      .map(enriquecerProduto)
      .filter((produto) => produto.quantidade_atual <= 0
        || (produto.dias_para_esgotar !== null && produto.dias_para_esgotar <= 3))
      .map((produto) => ({
        id: produto.id,
        nome: produto.nome,
        categoria: produto.categoria,
        quantidade_atual: produto.quantidade_atual,
        unidade_medida: produto.unidade_medida,
        custo_unitario: produto.custo_unitario,
        taxa_consumo_diario: produto.taxa_consumo_diario,
        dias_para_esgotar: produto.dias_para_esgotar,
        motivo: produto.quantidade_atual <= 0 ? 'sem_stock' : 'esgotamento_proximo',
        quantidade_sugerida: produto.taxa_consumo_diario > 0
          ? Math.max(1, Math.ceil(produto.taxa_consumo_diario * 7 - produto.quantidade_atual))
          : 1,
      }));

    res.json({ total: itens.length, itens });
  } catch (erro) {
    next(erro);
  }
});

// Estatísticas completas (por categoria, stock atual, custo diário e comparação mensal)
router.get('/estatisticas', async (req, res, next) => {
  try {
    const idUtilizador = req.utilizador.id;

    const porCategoria = await todos(
      `SELECT c.id, c.nome AS categoria,
              COUNT(DISTINCT p.id) AS total_produtos,
              COALESCE(SUM(CASE WHEN h.tipo_movimento = 'entrada'
                                THEN ABS(h.quantidade_alterada) * p.custo_unitario
                                ELSE 0 END), 0) AS total_gasto,
              COALESCE(SUM(DISTINCT p.quantidade_atual * p.custo_unitario), 0) AS valor_stock
       FROM categorias c
       LEFT JOIN produtos p ON p.id_categoria = c.id AND p.id_utilizador = ?
       LEFT JOIN historico_movimentos h ON h.id_produto = p.id
       GROUP BY c.id, c.nome
       ORDER BY total_gasto DESC, c.nome COLLATE NOCASE`,
      [idUtilizador],
    );

    const resumoStock = await obter(
      `SELECT COALESCE(SUM(quantidade_atual * custo_unitario), 0) AS valor_stock_atual,
              COALESCE(SUM(taxa_consumo_diario * custo_unitario), 0) AS custo_diario_estimado
       FROM produtos
       WHERE id_utilizador = ?`,
      [idUtilizador],
    );

    const porMes = await todos(
      `SELECT strftime('%Y-%m', data_compra) AS mes,
              COALESCE(SUM(total), 0) AS total_gasto,
              COUNT(id) AS num_compras
       FROM compras
       WHERE id_utilizador = ?
       GROUP BY strftime('%Y-%m', data_compra)
       ORDER BY mes DESC
       LIMIT 6`,
      [idUtilizador],
    );

    const agora = new Date();
    const mesAtualKey = `${agora.getUTCFullYear()}-${String(agora.getUTCMonth() + 1).padStart(2, '0')}`;
    const dataMesAnterior = new Date(Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth() - 1, 1));
    const mesAnteriorKey = `${dataMesAnterior.getUTCFullYear()}-${String(dataMesAnterior.getUTCMonth() + 1).padStart(2, '0')}`;

    const regAtual = porMes.find((m) => m.mes === mesAtualKey);
    const regAnterior = porMes.find((m) => m.mes === mesAnteriorKey);

    const gastoAtual = arredondar(regAtual?.total_gasto || 0, 2);
    const gastoAnterior = arredondar(regAnterior?.total_gasto || 0, 2);
    const diferenca = arredondar(gastoAtual - gastoAnterior, 2);
    const percentagem = gastoAnterior > 0 ? Math.round((diferenca / gastoAnterior) * 100) : 0;

    const formatadas = porCategoria.map((linha) => ({
      ...linha,
      total_gasto: arredondar(linha.total_gasto, 2),
      valor_stock: arredondar(linha.valor_stock, 2),
    }));

    res.json({
      total_geral: arredondar(formatadas.reduce((soma, linha) => soma + linha.total_gasto, 0), 2),
      valor_stock_atual: arredondar(resumoStock?.valor_stock_atual || 0, 2),
      custo_diario_estimado: arredondar(resumoStock?.custo_diario_estimado || 0, 2),
      por_categoria: formatadas,
      por_mes: porMes.reverse().map((m) => ({
        mes: m.mes,
        total_gasto: arredondar(m.total_gasto, 2),
        num_compras: m.num_compras,
      })),
      comparacao_mensal: {
        mes_atual: mesAtualKey,
        gasto_atual: gastoAtual,
        mes_anterior: mesAnteriorKey,
        gasto_anterior: gastoAnterior,
        diferenca,
        percentagem,
      },
    });
  } catch (erro) {
    next(erro);
  }
});

// Download de todos os dados em JSON
router.get('/exportar-json', async (req, res, next) => {
  try {
    const idUtilizador = req.utilizador.id;

    const utilizador = await obter(
      'SELECT id, nome, email, data_registo FROM utilizadores WHERE id = ?',
      [idUtilizador],
    );
    const categorias = await todos('SELECT id, nome FROM categorias ORDER BY nome COLLATE NOCASE');
    const produtos = await listarProdutos(idUtilizador);
    const movimentos = await todos(
      `SELECT h.id, h.id_produto, p.nome AS produto, h.quantidade_alterada,
              h.tipo_movimento, h.data_movimento
       FROM historico_movimentos h
       JOIN produtos p ON p.id = h.id_produto
       WHERE p.id_utilizador = ?
       ORDER BY h.data_movimento ASC, h.id ASC`,
      [idUtilizador],
    );

    const dados = {
      exportado_em: agoraISO(),
      utilizador,
      categorias,
      produtos: produtos.map(enriquecerProduto),
      historico_movimentos: movimentos,
    };

    res
      .set('Content-Disposition', 'attachment; filename="pantrymath-dados.json"')
      .type('application/json; charset=utf-8')
      .send(JSON.stringify(dados, null, 2));
  } catch (erro) {
    next(erro);
  }
});

module.exports = { router };