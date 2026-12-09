# PantryMath API (backend)

Servidor Express + SQLite para a despensa. Não depende do Expo; corre em Node.

## Arrancar

```bash
npm install
npm run servidor
```

A base de dados `backend/pantrymath.db` e as 4 tabelas são criadas automaticamente.
Por omissão a API escuta na porta `3000` em todas as interfaces (acessível pela app móvel
na mesma rede através do IP da máquina).

Configuração opcional via variáveis de ambiente (`backend/.env.example`):

| Variável        | Descrição                                              |
| --------------- | ------------------------------------------------------ |
| `PORT`          | Porta do servidor (default `3000`)                     |
| `JWT_SECRET`    | Chave dos tokens; obrigatória se `NODE_ENV=production` |
| `PANTRYMATH_DB` | Caminho alternativo para o ficheiro `.db`              |

## Rotas

Públicas:

| Método | Rota       | Corpo                           |
| ------ | ---------- | ------------------------------- |
| POST   | `/registo` | `{ nome, email, password }`     |
| POST   | `/login`   | `{ email, password }` → `token` |
| GET    | `/health`  | —                               |

Protegidas (enviar `Authorization: Bearer <token>`):

| Método | Rota                     | Descrição                                                        |
| ------ | ------------------------ | ---------------------------------------------------------------- |
| GET    | `/categorias`            | Categorias existentes                                             |
| GET    | `/produtos`              | Produtos do utilizador; `?categoria=Lacticínios&ordenar=validade` |
| POST   | `/produtos`              | Cria produto + movimento `entrada`                                |
| DELETE | `/produtos/:id`          | Apaga produto e histórico associado                               |
| PUT    | `/produtos/:id/consumir` | Regista consumo e recalcula `taxa_consumo_diario`                 |
| GET    | `/alertas`               | Validade ≤ 3 dias ou previsão de rutura < 2 dias                  |
| GET    | `/lista-compras`         | Stock a zero ou rutura prevista ≤ 3 dias                          |
| GET    | `/estatisticas`          | Gasto total por categoria                                         |
| GET    | `/exportar-json`         | Download JSON de todos os dados do utilizador                     |

Opções de `ordenar`: `validade` (default), `nome`, `quantidade`, `consumo`.

### Exemplo: registar um consumo

Passou de 6 pacotes de leite para 2:

```http
PUT /produtos/1/consumir
Authorization: Bearer <token>
Content-Type: application/json

{ "quantidade_atual": 2 }
```

Alternativamente: `{ "quantidade_consumida": 4 }`.

A resposta inclui `taxa_consumo_diario = quantidade_consumida / dias_passados`,
`dias_para_esgotar = quantidade_atual / taxa` e a data prevista de rutura.
`dias_passados` vem do último movimento do produto (mínimo de 1 dia).

### Campos de `POST /produtos`

```json
{
  "nome": "Leite meio-gordo",
  "categoria": "Lacticínios",
  "quantidade_atual": 6,
  "unidade_medida": "pacote",
  "custo_unitario": 1.15,
  "data_validade": "2026-12-05",
  "taxa_consumo_diario": 0
}
```

`id_categoria` também é aceite em vez de `categoria`.
