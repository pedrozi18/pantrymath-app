// Funções partilhadas pelos routers: validação, datas e formatação de números.

const MILSEGUNDOS_POR_DIA = 24 * 60 * 60 * 1000;

function falhar(mensagem, status = 400) {
  const erro = new Error(mensagem);
  erro.status = status;
  return erro;
}

function textoObrigatorio(valor, nome, tamanhoMaximo = 255) {
  if (typeof valor !== 'string' || !valor.trim()) {
    throw falhar(`O campo "${nome}" é obrigatório.`);
  }
  const texto = valor.trim();
  if (texto.length > tamanhoMaximo) {
    throw falhar(`O campo "${nome}" não pode exceder ${tamanhoMaximo} caracteres.`);
  }
  return texto;
}

function numero(valor, nome, { obrigatorio = true, minimo = 0, maximo = Infinity } = {}) {
  if (valor === undefined || valor === null || valor === '') {
    if (obrigatorio) throw falhar(`O campo "${nome}" é obrigatório.`);
    return null;
  }

  const convertido = Number(valor);
  if (!Number.isFinite(convertido)) {
    throw falhar(`O campo "${nome}" deve ser um número.`);
  }
  if (convertido < minimo || convertido > maximo) {
    const mensagem = maximo === Infinity
      ? `O campo "${nome}" deve ser maior ou igual a ${minimo}.`
      : `O campo "${nome}" deve estar entre ${minimo} e ${maximo}.`;
    throw falhar(mensagem);
  }
  return convertido;
}

function dataOpcional(valor, nome) {
  if (valor === undefined || valor === null || valor === '') return null;

  const data = new Date(valor);
  if (Number.isNaN(data.getTime())) {
    throw falhar(`O campo "${nome}" não é uma data válida.`);
  }
  return data.toISOString();
}

function inteiroPositivo(valor, nome) {
  const id = numero(valor, nome, { minimo: 1 });
  if (!Number.isInteger(id)) {
    throw falhar(`O campo "${nome}" deve ser um número inteiro.`);
  }
  return id;
}

function arredondar(valor, casas = 2) {
  return Number(Number(valor).toFixed(casas));
}

function agoraISO() {
  return new Date().toISOString();
}

function diasEntre(dataInicial, dataFinal = new Date()) {
  const inicio = new Date(dataInicial).getTime();
  if (Number.isNaN(inicio)) return 1;
  return Math.max(0, Math.floor((dataFinal.getTime() - inicio) / MILSEGUNDOS_POR_DIA));
}

module.exports = {
  MILSEGUNDOS_POR_DIA,
  falhar,
  textoObrigatorio,
  numero,
  dataOpcional,
  inteiroPositivo,
  arredondar,
  agoraISO,
  diasEntre,
};
