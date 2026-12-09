// Ponto de entrada da API PantryMath.
// Arranca com: npm run servidor

const express = require('express');
const cors = require('cors');

const { inicializar } = require('./database');
const auth = require('./auth');
const produtos = require('./produtos');
const { falhar } = require('./auxiliares');

const app = express();
app.disable('x-powered-by');

app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.get('/health', (req, res) => {
  res.json({ estado: 'ok', servico: 'PantryMath API', agora: new Date().toISOString() });
});

// Rotas públicas: /registo e /login. Todas as outras exigem Bearer token.
app.use('/', auth.router);
app.use('/', produtos.router);

app.use((req, res, next) => next(falhar('Rota não encontrada.', 404)));

app.use((erro, req, res, next) => {
  const status = erro.status || (erro.type === 'entity.parse.failed' ? 400 : 500);
  if (status >= 500) console.error(erro);
  res.status(status).json({
    erro: status >= 500 ? 'Erro interno do servidor.' : erro.message,
  });
});

async function iniciar() {
  await inicializar();
  const porta = Number(process.env.PORT) || 3000;

  // 0.0.0.0 permite que a app móvel na mesma rede aceda via IP da máquina.
  const servidor = app.listen(porta, '0.0.0.0', () => {
    console.log(`PantryMath API pronta em http://localhost:${porta}`);
  });
  return servidor;
}

if (require.main === module) {
  iniciar().catch((erro) => {
    console.error('Não foi possível arrancar a API:', erro);
    process.exitCode = 1;
  });
}

module.exports = { app, iniciar };
