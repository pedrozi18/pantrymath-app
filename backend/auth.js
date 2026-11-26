// Fase 2 — Registo, login e middleware de proteção das rotas com JWT.

const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

const { executar, obter } = require('./database');
const { falhar, textoObrigatorio } = require('./auxiliares');

const router = express.Router();
const EMAIL_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SALTI_ROUNDS = 10;
const VALIDADE_TOKEN = '7d';

function segredoJwt() {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;

  if (process.env.NODE_ENV === 'production') {
    throw falhar('A variável JWT_SECRET é obrigatória em produção.', 500);
  }

  // Apenas para desenvolvimento local: definir JWT_SECRET no .env em produção.
  return 'pantrymath-chave-de-desenvolvimento-alterar-em-producao';
}

function autenticar(req, res, next) {
  const cabecalho = req.headers.authorization || '';
  const [esquema, token] = cabecalho.split(' ');

  if (!token || esquema.toLowerCase() !== 'bearer') {
    return next(falhar('Token de acesso em falta. Envie: Authorization: Bearer <token>', 401));
  }

  try {
    req.utilizador = jwt.verify(token, segredoJwt());
    return next();
  } catch {
    return next(falhar('Token inválido ou expirado.', 401));
  }
}

router.post('/registo', async (req, res) => {
  const nome = textoObrigatorio(req.body?.nome, 'nome', 120);
  const email = textoObrigatorio(req.body?.email, 'email', 254).toLowerCase();

  if (!EMAIL_VALIDO.test(email)) {
    throw falhar('Introduza um email válido.');
  }

  const password = textoObrigatorio(req.body?.password, 'password', 72);
  if (password.length < 6) {
    throw falhar('A password deve ter pelo menos 6 caracteres.');
  }

  const existente = await obter('SELECT id FROM utilizadores WHERE email = ?', [email]);
  if (existente) {
    throw falhar('Já existe um utilizador com este email.', 409);
  }

  const passwordHash = await bcrypt.hash(password, SALTI_ROUNDS);

  let resultado;
  try {
    resultado = await executar(
      'INSERT INTO utilizadores (nome, email, password_hash) VALUES (?, ?, ?)',
      [nome, email, passwordHash],
    );
  } catch (erro) {
    if (erro.code?.startsWith('SQLITE_CONSTRAINT')) {
      throw falhar('Já existe um utilizador com este email.', 409);
    }
    throw erro;
  }

  res.status(201).json({
    mensagem: 'Utilizador registado com sucesso.',
    utilizador: { id: resultado.lastID, nome, email },
  });
});

router.post('/login', async (req, res) => {
  const email = textoObrigatorio(req.body?.email, 'email', 254).toLowerCase();
  const password = textoObrigatorio(req.body?.password, 'password', 72);

  const utilizador = await obter(
    'SELECT id, nome, email, password_hash, data_registo FROM utilizadores WHERE email = ?',
    [email],
  );

  if (!utilizador || !(await bcrypt.compare(password, utilizador.password_hash))) {
    throw falhar('Email ou password incorretos.', 401);
  }

  const token = jwt.sign(
    { id: utilizador.id, email: utilizador.email },
    segredoJwt(),
    { expiresIn: VALIDADE_TOKEN },
  );

  res.json({
    token,
    tipo: 'Bearer',
    validade: VALIDADE_TOKEN,
    utilizador: {
      id: utilizador.id,
      nome: utilizador.nome,
      email: utilizador.email,
      data_registo: utilizador.data_registo,
    },
  });
});

module.exports = { router, autenticar };
