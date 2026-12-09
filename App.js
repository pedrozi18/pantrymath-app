import React, { useState, useEffect, useCallback } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  SafeAreaView,
  StatusBar,
  Alert,
  Switch,
  ActivityIndicator,
  Platform
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const CATEGORIAS = ['Lacticínios', 'Mercearia', 'Frescos', 'Limpeza', 'Bebidas', 'Talho'];
const UNIDADES = ['Un', 'L', 'Kg', 'g', 'ml', 'Cx'];

const CORES_CATEGORIA = {
  'Lacticínios': '#0EA5E9',
  'Mercearia': '#6366F1',
  'Frescos': '#10B981',
  'Limpeza': '#F59E0B',
  'Bebidas': '#EC4899',
  'Talho': '#EF4444'
};

const ICONES_CATEGORIA = {
  'Lacticínios': 'water-outline',
  'Mercearia': 'cube-outline',
  'Frescos': 'leaf-outline',
  'Limpeza': 'sparkles-outline',
  'Bebidas': 'wine-outline',
  'Talho': 'restaurant-outline'
};

const TEMAS_FUNDO = {
  bege: {
    id: 'bege',
    nome: 'Bege Claro',
    bg: '#F7F4EE',
    card: '#FFFFFF',
    border: '#E8E1D5',
    accentBg: '#EFEAE0',
    shelfWood: '#D6C7B2',
    shelfShadow: '#B8A68E',
    shelfBack: '#F2ECE1'
  },
  branco: {
    id: 'branco',
    nome: 'Branco Puro',
    bg: '#F8FAFC',
    card: '#FFFFFF',
    border: '#E2E8F0',
    accentBg: '#F1F5F9',
    shelfWood: '#CBD5E1',
    shelfShadow: '#94A3B8',
    shelfBack: '#F1F5F9'
  },
  menta: {
    id: 'menta',
    nome: 'Menta Suave',
    bg: '#F0FDF4',
    card: '#FFFFFF',
    border: '#D1FAE5',
    accentBg: '#DCFCE7',
    shelfWood: '#A7F3D0',
    shelfShadow: '#6EE7B7',
    shelfBack: '#ECFDF5'
  },
  lavanda: {
    id: 'lavanda',
    nome: 'Lavanda',
    bg: '#F5F3FF',
    card: '#FFFFFF',
    border: '#E9D5FF',
    accentBg: '#EDE9FE',
    shelfWood: '#DDD6FE',
    shelfShadow: '#C4B5FD',
    shelfBack: '#F3E8FF'
  }
};

function obterUrlInicial() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const guardada = window.localStorage.getItem('pm_api_url');
      if (guardada) return guardada;
      const host = window.location?.hostname;
      if (host && !host.includes('vercel.app')) {
        return `http://${host}:3000`;
      }
    }
  } catch {}
  return 'http://localhost:3000';
}

function guardarLocal(chave, valor) {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      if (valor === null) window.localStorage.removeItem(chave);
      else window.localStorage.setItem(chave, valor);
    }
  } catch {}
}

function lerLocal(chave) {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage.getItem(chave);
    }
  } catch {}
  return null;
}

function obterVisualEmbalagem(item) {
  const nome = (item.nome || '').toLowerCase();
  const cat = item.categoria || 'Mercearia';
  const un = (item.unidade || '').toLowerCase();

  if (
    nome.includes('leite') ||
    nome.includes('sumo') ||
    nome.includes('bebida') ||
    nome.includes('água') ||
    nome.includes('agua') ||
    cat === 'Bebidas' ||
    (cat === 'Lacticínios' && (un === 'l' || un === 'ml'))
  ) {
    return { tipo: 'caixa_leite', icone: 'water' };
  }

  if (
    cat === 'Limpeza' ||
    nome.includes('detergente') ||
    nome.includes('lixívia') ||
    nome.includes('spray') ||
    nome.includes('sabão')
  ) {
    return { tipo: 'frasco_limpeza', icone: 'sparkles' };
  }

  if (cat === 'Frescos') {
    return { tipo: 'cesto_frescos', icone: 'leaf' };
  }

  if (cat === 'Talho') {
    return { tipo: 'bandeja_talho', icone: 'restaurant' };
  }

  if (cat === 'Lacticínios') {
    return { tipo: 'pote_lacticinio', icone: 'nutrition' };
  }

  return { tipo: 'frasco_mercearia', icone: 'cube' };
}

export default function App() {
  // Registo PWA
  useEffect(() => {
    if (typeof document !== 'undefined') {
      const link = document.createElement('link');
      link.rel = 'manifest';
      link.href = '/manifest.json';
      document.head.appendChild(link);
    }
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
  }, []);

  // Autenticação e Ligação API
  const [apiUrl, setApiUrl] = useState(obterUrlInicial);
  const [token, setToken] = useState(() => lerLocal('pm_token'));
  const [utilizador, setUtilizador] = useState(() => {
    const raw = lerLocal('pm_user');
    return raw ? JSON.parse(raw) : null;
  });

  // Estado do Ecrã de Login / Registo
  const [modoRegisto, setModoRegisto] = useState(false);
  const [authNome, setAuthNome] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authErro, setAuthErro] = useState('');
  const [authCarregando, setAuthCarregando] = useState(false);
  const [mostrarConfigApi, setMostrarConfigApi] = useState(false);

  // Navegação e Tema
  const [abaAtiva, setAbaAtiva] = useState('despensa');
  const [temaId, setTemaId] = useState('bege');
  const tema = TEMAS_FUNDO[temaId];

  // Filtros e Modo de Visualização da Despensa
  const [vistaDespensa, setVistaDespensa] = useState('prateleiras');
  const [categoriaFiltro, setCategoriaFiltro] = useState('Todas');
  const [pesquisa, setPesquisa] = useState('');
  const [ordenacao, setOrdenacao] = useState('urgencia');
  const [produtoModalId, setProdutoModalId] = useState(null);

  // Dados Sincronizados com o Backend
  const [produtos, setProdutos] = useState([]);
  const [carrinho, setCarrinho] = useState([]);
  const [historicoCompras, setHistoricoCompras] = useState([]);
  const [carregandoDados, setCarregandoDados] = useState(false);

  // Configurações
  const [nomeCasa, setNomeCasa] = useState('Residência Principal');
  const [numPessoas, setNumPessoas] = useState(2);
  const [diasAlerta, setDiasAlerta] = useState(3);
  const [alertaValidade, setAlertaValidade] = useState(true);
  const [alertaRutura, setAlertaRutura] = useState(true);
  const [reposicaoAuto, setReposicaoAuto] = useState(4);

  // Modal de Adicionar ao Carrinho
  const [modalVisivel, setModalVisivel] = useState(false);
  const [novoNome, setNovoNome] = useState('');
  const [novaCategoria, setNovaCategoria] = useState('Mercearia');
  const [novaQuantidade, setNovaQuantidade] = useState('1');
  const [novaUnidade, setNovaUnidade] = useState('Un');
  const [novoPreco, setNovoPreco] = useState('');
  const [novaValidade, setNovaValidade] = useState('2026-12-25');
  const [novoConsumo, setNovoConsumo] = useState('0.5');

  const notificar = (titulo, mensagem) => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.alert(`${titulo}\n\n${mensagem}`);
    } else {
      Alert.alert(titulo, mensagem);
    }
  };

  // Helper para chamadas autenticadas à API
  const apiFetch = useCallback(async (rota, opcoes = {}) => {
    const base = apiUrl.replace(/\/+$/, '');
    const resposta = await fetch(`${base}${rota}`, {
      ...opcoes,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(opcoes.headers || {})
      }
    });

    if (resposta.status === 401) {
      terminarSessao();
      throw new Error('Sessão expirada. Inicia sessão novamente.');
    }

    if (resposta.status === 204) return null;

    const dados = await resposta.json().catch(() => ({}));
    if (!resposta.ok) {
      throw new Error(dados.erro || `Erro HTTP ${resposta.status}`);
    }
    return dados;
  }, [apiUrl, token]);

  const mapearProdutoBackend = (p) => ({
    id: String(p.id),
    nome: p.nome,
    categoria: p.categoria,
    quantidade: Number(p.quantidade_atual) || 0,
    unidade: p.unidade_medida || 'Un',
    preco: Number(p.custo_unitario) || 0,
    validade: p.data_validade ? String(p.data_validade).split('T')[0] : 'Sem validade',
    consumoDiario: Number(p.taxa_consumo_diario) || 0,
    diasParaEsgotar: p.dias_para_esgotar
  });

  // Carregar dados iniciais do servidor após login
  const sincronizarTudo = useCallback(async () => {
    if (!token) return;
    setCarregandoDados(true);
    try {
      const [resProdutos, resCompras] = await Promise.all([
        apiFetch('/produtos'),
        apiFetch('/compras')
      ]);
      setProdutos((resProdutos.produtos || []).map(mapearProdutoBackend));
      setHistoricoCompras(resCompras.compras || []);
    } catch (erro) {
      console.warn('Erro ao sincronizar:', erro.message);
    } finally {
      setCarregandoDados(false);
    }
  }, [token, apiFetch]);

  useEffect(() => {
    if (token) {
      sincronizarTudo();
    }
  }, [token, sincronizarTudo]);

  // --- AUTENTICAÇÃO ---
  const submeterAuth = async () => {
    setAuthErro('');
    if (!authEmail.trim() || !authPassword.trim() || (modoRegisto && !authNome.trim())) {
      setAuthErro('Preenche todos os campos obrigatórios.');
      return;
    }

    setAuthCarregando(true);
    const base = apiUrl.replace(/\/+$/, '');
    guardarLocal('pm_api_url', base);

    try {
      if (modoRegisto) {
        const regRes = await fetch(`${base}/registo`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            nome: authNome.trim(),
            email: authEmail.trim(),
            password: authPassword
          })
        });
        const regDados = await regRes.json().catch(() => ({}));
        if (!regRes.ok) throw new Error(regDados.erro || 'Erro ao criar conta.');
      }

      const loginRes = await fetch(`${base}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: authEmail.trim(),
          password: authPassword
        })
      });
      const loginDados = await loginRes.json().catch(() => ({}));
      if (!loginRes.ok) throw new Error(loginDados.erro || 'Falha ao iniciar sessão.');

      guardarLocal('pm_token', loginDados.token);
      guardarLocal('pm_user', JSON.stringify(loginDados.utilizador));
      setToken(loginDados.token);
      setUtilizador(loginDados.utilizador);
      if (loginDados.utilizador?.nome) {
        setNomeCasa(`Despensa de ${loginDados.utilizador.nome.split(' ')[0]}`);
      }
    } catch (erro) {
      const msg = erro.message.includes('Failed to fetch') || erro.message.includes('Network')
        ? `Não foi possível ligar a ${base}. Verifica se o servidor está a correr.`
        : erro.message;
      setAuthErro(msg);
    } finally {
      setAuthCarregando(false);
    }
  };

  const terminarSessao = () => {
    guardarLocal('pm_token', null);
    guardarLocal('pm_user', null);
    setToken(null);
    setUtilizador(null);
    setProdutos([]);
    setCarrinho([]);
    setHistoricoCompras([]);
  };

  // --- MOTOR PANTRYMATH ---
  const calcularDias = (qtd, consumo, diasBackend = null) => {
    if (qtd <= 0) return 0;
    if (diasBackend !== null && diasBackend !== undefined) return Math.ceil(diasBackend);
    if (!consumo || consumo <= 0) return 999;
    return Math.ceil(qtd / consumo);
  };

  const alterarQuantidadeDespensa = async (id, delta) => {
    const alvo = produtos.find((p) => p.id === id);
    if (!alvo) return;

    try {
      if (delta < 0) {
        const consumirQtd = Math.min(Math.abs(delta), alvo.quantidade);
        if (consumirQtd <= 0) return;

        const res = await apiFetch(`/produtos/${id}/consumir`, {
          method: 'PUT',
          body: JSON.stringify({ quantidade_consumida: consumirQtd })
        });
        if (res?.produto) {
          const atualizado = mapearProdutoBackend(res.produto);
          setProdutos((atual) => atual.map((p) => (p.id === id ? atualizado : p)));
        }
      } else {
        const res = await apiFetch(`/produtos/${id}/repor`, {
          method: 'POST',
          body: JSON.stringify({ quantidade: delta })
        });
        if (res?.produto) {
          const atualizado = mapearProdutoBackend(res.produto);
          setProdutos((atual) => atual.map((p) => (p.id === id ? atualizado : p)));
        }
      }
    } catch (erro) {
      notificar('Erro ao atualizar stock', erro.message);
    }
  };

  const removerProdutoDespensa = async (id, nome) => {
    const executarRemocao = async () => {
      try {
        await apiFetch(`/produtos/${id}`, { method: 'DELETE' });
        setProdutos((atual) => atual.filter((p) => p.id !== id));
        if (produtoModalId === id) setProdutoModalId(null);
      } catch (erro) {
        notificar('Erro ao eliminar', erro.message);
      }
    };

    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      if (window.confirm(`Eliminar "${nome}" do inventário?`)) {
        await executarRemocao();
      }
    } else {
      Alert.alert('Remover da Despensa', `Eliminar "${nome}" do inventário?`, [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Eliminar', style: 'destructive', onPress: executarRemocao }
      ]);
    }
  };

  // --- LÓGICA DO CARRINHO DE COMPRAS ---
  const adicionarSugestaoAoCarrinho = (item) => {
    const existe = carrinho.find((c) => c.nome.toLowerCase() === item.nome.toLowerCase());
    if (existe) {
      setCarrinho((atual) =>
        atual.map((c) =>
          c.id === existe.id
            ? { ...c, quantidade: Number((c.quantidade + reposicaoAuto).toFixed(1)) }
            : c
        )
      );
    } else {
      setCarrinho([
        {
          id: Date.now().toString(),
          nome: item.nome,
          categoria: item.categoria,
          quantidade: reposicaoAuto,
          unidade: item.unidade,
          preco: item.preco,
          validade: '2026-12-30',
          consumoDiario: item.consumoDiario || 0.5
        },
        ...carrinho
      ]);
    }
  };

  const adicionarManualAoCarrinho = () => {
    if (!novoNome.trim()) {
      notificar('Campo Obrigatório', 'Indica o nome do produto.');
      return;
    }
    const qtd = parseFloat(novaQuantidade.replace(',', '.'));
    const preco = parseFloat(novoPreco.replace(',', '.')) || 0;
    const consumo = parseFloat(novoConsumo.replace(',', '.')) || 0.5;

    if (isNaN(qtd) || qtd <= 0) {
      notificar('Quantidade Inválida', 'Insere uma quantidade maior que zero.');
      return;
    }

    const novoItem = {
      id: Date.now().toString(),
      nome: novoNome.trim(),
      categoria: novaCategoria,
      quantidade: qtd,
      unidade: novaUnidade,
      preco: preco,
      validade: novaValidade.trim() || '2026-12-31',
      consumoDiario: consumo
    };

    setCarrinho([novoItem, ...carrinho]);
    setNovoNome('');
    setNovaQuantidade('1');
    setNovoPreco('');
    setNovoConsumo('0.5');
    setModalVisivel(false);
  };

  const removerDoCarrinho = (id) => {
    setCarrinho((atual) => atual.filter((c) => c.id !== id));
  };

  const finalizarCompra = async () => {
    if (carrinho.length === 0) return;

    try {
      const payload = {
        itens: carrinho.map((item) => ({
          nome: item.nome,
          categoria: item.categoria,
          quantidade: item.quantidade,
          unidade_medida: item.unidade,
          custo_unitario: item.preco,
          data_validade: item.validade,
          taxa_consumo_diario: item.consumoDiario
        }))
      };

      const res = await apiFetch('/compras/finalizar', {
        method: 'POST',
        body: JSON.stringify(payload)
      });

      setCarrinho([]);
      await sincronizarTudo();
      notificar(
        'Compra Guardada na Base de Dados',
        `Total de ${(res?.compra?.total || 0).toFixed(2)}€ registado no histórico e stock atualizado!`
      );
    } catch (erro) {
      notificar('Erro ao finalizar compra', erro.message);
    }
  };

  // --- ECRÃ DE LOGIN / REGISTO (SE NÃO AUTENTICADO) ---
  if (!token) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: tema.bg, justifyContent: 'center', padding: 24 }]}>
        <StatusBar barStyle="dark-content" backgroundColor={tema.bg} />
        <View style={[styles.authCard, { backgroundColor: tema.card, borderColor: tema.border }]}>
          <Text style={styles.brandTag}>PANTRYMATH PRO</Text>
          <Text style={styles.pageTitle}>{modoRegisto ? 'Criar Conta' : 'Bem-vindo de volta'}</Text>
          <Text style={styles.pageSubtitle}>
            {modoRegisto
              ? 'Cria a tua conta para sincronizar a despensa'
              : 'Inicia sessão para aceder à tua despensa'}
          </Text>

          {authErro ? (
            <View style={styles.authErrorBox}>
              <Ionicons name="alert-circle" size={18} color="#DC2626" />
              <Text style={styles.authErrorText}>{authErro}</Text>
            </View>
          ) : null}

          {modoRegisto && (
            <>
              <Text style={styles.fieldLabel}>Nome</Text>
              <TextInput
                style={[styles.input, { backgroundColor: tema.bg, borderColor: tema.border }]}
                placeholder="Ex: Pedro"
                placeholderTextColor="#94A3B8"
                value={authNome}
                onChangeText={setAuthNome}
              />
            </>
          )}

          <Text style={styles.fieldLabel}>Email</Text>
          <TextInput
            style={[styles.input, { backgroundColor: tema.bg, borderColor: tema.border }]}
            placeholder="email@exemplo.com"
            placeholderTextColor="#94A3B8"
            autoCapitalize="none"
            keyboardType="email-address"
            value={authEmail}
            onChangeText={setAuthEmail}
          />

          <Text style={styles.fieldLabel}>Palavra-passe</Text>
          <TextInput
            style={[styles.input, { backgroundColor: tema.bg, borderColor: tema.border }]}
            placeholder="Mínimo 6 caracteres"
            placeholderTextColor="#94A3B8"
            secureTextEntry
            value={authPassword}
            onChangeText={setAuthPassword}
          />

          <TouchableOpacity
            style={[styles.submitBtn, authCarregando && { opacity: 0.7 }]}
            disabled={authCarregando}
            onPress={submeterAuth}
          >
            {authCarregando ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.submitBtnText}>{modoRegisto ? 'Registar e Entrar' : 'Entrar'}</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={{ alignItems: 'center', marginTop: 12 }}
            onPress={() => {
              setModoRegisto(!modoRegisto);
              setAuthErro('');
            }}
          >
            <Text style={{ color: '#4F46E5', fontWeight: '700', fontSize: 13 }}>
              {modoRegisto ? 'Já tens conta? Inicia sessão' : 'Ainda não tens conta? Cria uma aqui'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={{ alignItems: 'center', marginTop: 18 }}
            onPress={() => setMostrarConfigApi(!mostrarConfigApi)}
          >
            <Text style={{ color: '#94A3B8', fontSize: 11, fontWeight: '600' }}>
              {mostrarConfigApi ? 'Ocultar endereço do servidor' : 'Configurar endereço do servidor API'}
            </Text>
          </TouchableOpacity>

          {mostrarConfigApi && (
            <View style={{ marginTop: 10 }}>
              <TextInput
                style={[styles.input, { backgroundColor: tema.bg, borderColor: tema.border, fontSize: 12 }]}
                value={apiUrl}
                onChangeText={setApiUrl}
                autoCapitalize="none"
                placeholder="http://localhost:3000"
              />
            </View>
          )}
        </View>
      </SafeAreaView>
    );
  }

  // Métricas Globais
  const criticos = produtos.filter(
    (p) => calcularDias(p.quantidade, p.consumoDiario, p.diasParaEsgotar) <= diasAlerta
  );
  const valorTotalStock = produtos.reduce((acc, p) => acc + p.quantidade * p.preco, 0);
  const custoDiarioEstimado = produtos.reduce((acc, p) => acc + p.consumoDiario * p.preco, 0);
  const totalCarrinho = carrinho.reduce((acc, item) => acc + item.quantidade * item.preco, 0);

  const ultimaCompra = historicoCompras[0];
  const diferencaUltima = ultimaCompra ? totalCarrinho - ultimaCompra.total : 0;
  const percentagemDiff =
    ultimaCompra && ultimaCompra.total > 0
      ? Math.round((diferencaUltima / ultimaCompra.total) * 100)
      : 0;

  // --- COMPONENTE VISUAL DE EMBALAGEM NA PRATELEIRA ---
  const renderItemPrateleira = (item) => {
    const dias = calcularDias(item.quantidade, item.consumoDiario, item.diasParaEsgotar);
    const esgotado = item.quantidade <= 0;
    const isCritico = dias <= diasAlerta;
    const corCat = CORES_CATEGORIA[item.categoria] || '#4F46E5';
    const visual = obterVisualEmbalagem(item);

    const nivelEnchimento = esgotado
      ? 0
      : dias === 999
      ? 82
      : Math.max(14, Math.min(95, Math.round((dias / 12) * 100)));

    const corNivel = esgotado ? '#EF4444' : isCritico ? '#F59E0B' : corCat;

    return (
      <View key={item.id} style={styles.shelfSlot}>
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => setProdutoModalId(item.id)}
          onLongPress={() => removerProdutoDespensa(item.id, item.nome)}
          style={[
            styles.packageTouchArea,
            esgotado && { opacity: 0.55 }
          ]}
        >
          <View
            style={[
              styles.shelfQtyBadge,
              { backgroundColor: esgotado ? '#DC2626' : '#0F172A' }
            ]}
          >
            <Text style={styles.shelfQtyBadgeText}>
              {esgotado ? '0' : `${item.quantidade} ${item.unidade}`}
            </Text>
          </View>

          {isCritico && (
            <View style={styles.shelfAlertDot}>
              <Ionicons name="alert" size={10} color="#FFFFFF" />
            </View>
          )}

          {visual.tipo === 'caixa_leite' && (
            <View style={styles.pkgWrapper}>
              <View style={[styles.cartonCap, { backgroundColor: corCat }]} />
              <View style={[styles.cartonTopFold, { borderColor: corCat + '55' }]} />
              <View style={[styles.cartonBody, { borderColor: isCritico ? '#EF4444' : corCat + '66' }]}>
                <View style={[styles.pkgLiquidFill, { height: `${nivelEnchimento}%`, backgroundColor: corNivel + '28' }]} />
                <Ionicons name={visual.icone} size={18} color={corCat} />
                <Text style={styles.pkgCodeText}>{item.unidade}</Text>
              </View>
            </View>
          )}

          {visual.tipo === 'frasco_limpeza' && (
            <View style={styles.pkgWrapper}>
              <View style={[styles.sprayNozzle, { backgroundColor: corCat }]} />
              <View style={[styles.sprayNeck, { backgroundColor: corCat + '99' }]} />
              <View style={[styles.sprayBody, { borderColor: isCritico ? '#EF4444' : corCat + '66' }]}>
                <View style={[styles.pkgLiquidFill, { height: `${nivelEnchimento}%`, backgroundColor: corNivel + '28' }]} />
                <Ionicons name={visual.icone} size={18} color={corCat} />
              </View>
            </View>
          )}

          {visual.tipo === 'cesto_frescos' && (
            <View style={styles.pkgWrapper}>
              <View style={[styles.crateBody, { borderColor: isCritico ? '#EF4444' : corCat + '77' }]}>
                <View style={[styles.pkgLiquidFill, { height: `${nivelEnchimento}%`, backgroundColor: corNivel + '26' }]} />
                <Ionicons name={visual.icone} size={22} color={corCat} />
                <View style={[styles.crateSlat, { backgroundColor: corCat + '40' }]} />
              </View>
            </View>
          )}

          {visual.tipo === 'bandeja_talho' && (
            <View style={styles.pkgWrapper}>
              <View style={[styles.trayBody, { borderColor: isCritico ? '#EF4444' : corCat + '77' }]}>
                <View style={[styles.pkgLiquidFill, { height: `${nivelEnchimento}%`, backgroundColor: corNivel + '26' }]} />
                <Ionicons name={visual.icone} size={20} color={corCat} />
              </View>
            </View>
          )}

          {(visual.tipo === 'frasco_mercearia' || visual.tipo === 'pote_lacticinio') && (
            <View style={styles.pkgWrapper}>
              <View style={[styles.jarLid, { backgroundColor: corCat }]} />
              <View style={[styles.jarBody, { borderColor: isCritico ? '#EF4444' : corCat + '66' }]}>
                <View style={[styles.pkgLiquidFill, { height: `${nivelEnchimento}%`, backgroundColor: corNivel + '28' }]} />
                <Ionicons name={visual.icone} size={18} color={corCat} />
              </View>
            </View>
          )}

          <Text style={styles.shelfItemName} numberOfLines={2}>
            {item.nome}
          </Text>
          <Text
            style={[
              styles.shelfItemDays,
              isCritico && { color: '#DC2626', fontWeight: '800' }
            ]}
          >
            {esgotado ? 'Esgotado' : dias === 999 ? `${item.preco.toFixed(2)}€` : `${dias}d rest.`}
          </Text>
        </TouchableOpacity>

        <View style={[styles.shelfMiniControls, { backgroundColor: tema.card, borderColor: tema.border }]}>
          <TouchableOpacity
            style={styles.shelfMiniBtn}
            onPress={() => alterarQuantidadeDespensa(item.id, -1)}
          >
            <Ionicons name="remove" size={13} color="#0F172A" />
          </TouchableOpacity>
          <View style={[styles.shelfMiniDivider, { backgroundColor: tema.border }]} />
          <TouchableOpacity
            style={styles.shelfMiniBtn}
            onPress={() => alterarQuantidadeDespensa(item.id, 1)}
          >
            <Ionicons name="add" size={13} color="#4F46E5" />
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  // --- ABA 1: DESPENSA ---
  const renderDespensa = () => {
    let lista = produtos.filter((p) => {
      const matchCat = categoriaFiltro === 'Todas' || p.categoria === categoriaFiltro;
      const matchPesq = p.nome.toLowerCase().includes(pesquisa.toLowerCase());
      return matchCat && matchPesq;
    });

    if (ordenacao === 'urgencia') {
      lista = [...lista].sort(
        (a, b) =>
          calcularDias(a.quantidade, a.consumoDiario, a.diasParaEsgotar) -
          calcularDias(b.quantidade, b.consumoDiario, b.diasParaEsgotar)
      );
    } else {
      lista = [...lista].sort((a, b) => a.nome.localeCompare(b.nome));
    }

    const categoriasParaMostrar =
      categoriaFiltro === 'Todas'
        ? CATEGORIAS.filter((cat) => lista.some((p) => p.categoria === cat))
        : [categoriaFiltro];

    return (
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.brandTag}>PANTRYMATH PRO • ONLINE</Text>
            <Text style={styles.pageTitle}>{nomeCasa}</Text>
          </View>

          <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
            <View style={[styles.viewSwitchBox, { backgroundColor: tema.card, borderColor: tema.border }]}>
              <TouchableOpacity
                style={[styles.viewSwitchBtn, vistaDespensa === 'prateleiras' && styles.viewSwitchBtnActive]}
                onPress={() => setVistaDespensa('prateleiras')}
              >
                <Ionicons
                  name="grid"
                  size={14}
                  color={vistaDespensa === 'prateleiras' ? '#FFFFFF' : '#64748B'}
                />
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.viewSwitchBtn, vistaDespensa === 'lista' && styles.viewSwitchBtnActive]}
                onPress={() => setVistaDespensa('lista')}
              >
                <Ionicons
                  name="list"
                  size={15}
                  color={vistaDespensa === 'lista' ? '#FFFFFF' : '#64748B'}
                />
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={[styles.sortPill, { backgroundColor: tema.card, borderColor: tema.border }]}
              onPress={() => setOrdenacao(ordenacao === 'urgencia' ? 'nome' : 'urgencia')}
            >
              <Ionicons name="swap-vertical" size={14} color="#4F46E5" />
              <Text style={styles.sortPillText}>
                {ordenacao === 'urgencia' ? 'Urgência' : 'A-Z'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.kpiRow}>
          <View style={[styles.kpiCard, { backgroundColor: tema.card, borderColor: tema.border }]}>
            <Text style={styles.kpiLabel}>ITENS ATIVOS</Text>
            <Text style={styles.kpiValue}>{produtos.length}</Text>
          </View>
          <View style={[styles.kpiCard, { backgroundColor: tema.card, borderColor: tema.border }]}>
            <Text style={styles.kpiLabel}>VALOR STOCK</Text>
            <Text style={[styles.kpiValue, { color: '#4F46E5' }]}>{valorTotalStock.toFixed(2)}€</Text>
          </View>
          <View
            style={[
              styles.kpiCard,
              { backgroundColor: tema.card, borderColor: tema.border },
              criticos.length > 0 && styles.kpiCardAlert
            ]}
          >
            <Text style={[styles.kpiLabel, criticos.length > 0 && { color: '#DC2626' }]}>ALERTAS</Text>
            <Text style={[styles.kpiValue, criticos.length > 0 && { color: '#DC2626' }]}>
              {criticos.length}
            </Text>
          </View>
        </View>

        <View style={[styles.searchBox, { backgroundColor: tema.card, borderColor: tema.border }]}>
          <Ionicons name="search" size={18} color="#94A3B8" />
          <TextInput
            style={styles.searchInput}
            placeholder="Pesquisar na despensa..."
            placeholderTextColor="#94A3B8"
            value={pesquisa}
            onChangeText={setPesquisa}
          />
          {pesquisa.length > 0 && (
            <TouchableOpacity onPress={() => setPesquisa('')}>
              <Ionicons name="close-circle" size={18} color="#94A3B8" />
            </TouchableOpacity>
          )}
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsRow}>
          {['Todas', ...CATEGORIAS].map((cat) => {
            const ativo = categoriaFiltro === cat;
            return (
              <TouchableOpacity
                key={cat}
                style={[
                  styles.chip,
                  { backgroundColor: tema.card, borderColor: tema.border },
                  ativo && styles.chipAtivo
                ]}
                onPress={() => setCategoriaFiltro(cat)}
              >
                <Text style={[styles.chipText, ativo && styles.chipTextAtivo]}>{cat}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {carregandoDados ? (
          <ActivityIndicator size="large" color="#4F46E5" style={{ marginVertical: 30 }} />
        ) : lista.length === 0 ? (
          <View style={[styles.emptyBox, { backgroundColor: tema.card, borderColor: tema.border }]}>
            <Ionicons name="cube-outline" size={34} color="#94A3B8" />
            <Text style={styles.emptyTitle}>Despensa Vazia</Text>
            <Text style={styles.emptySub}>
              Vai à aba Compras para registar a tua primeira compra e encher as prateleiras.
            </Text>
          </View>
        ) : vistaDespensa === 'prateleiras' ? (
          <View style={styles.cupboardFrame}>
            {categoriasParaMostrar.map((cat) => {
              const itensCat = lista.filter((p) => p.categoria === cat);
              if (itensCat.length === 0) return null;
              const corCat = CORES_CATEGORIA[cat] || '#4F46E5';
              const iconeCat = ICONES_CATEGORIA[cat] || 'cube-outline';
              const valorCat = itensCat.reduce((acc, i) => acc + i.quantidade * i.preco, 0);

              return (
                <View
                  key={cat}
                  style={[
                    styles.shelfUnit,
                    { backgroundColor: tema.shelfBack, borderColor: tema.border }
                  ]}
                >
                  <View style={styles.shelfHeader}>
                    <View style={styles.shelfTitleGroup}>
                      <View style={[styles.shelfIconPill, { backgroundColor: corCat + '20' }]}>
                        <Ionicons name={iconeCat} size={15} color={corCat} />
                      </View>
                      <Text style={styles.shelfCategoryTitle}>{cat}</Text>
                      <View style={styles.shelfCountPill}>
                        <Text style={styles.shelfCountText}>{itensCat.length}</Text>
                      </View>
                    </View>
                    <Text style={styles.shelfValueText}>{valorCat.toFixed(2)}€</Text>
                  </View>

                  <View style={styles.shelfItemsGrid}>
                    {itensCat.map((item) => renderItemPrateleira(item))}
                  </View>

                  <View style={[styles.shelfPlank, { backgroundColor: tema.shelfWood }]}>
                    <View style={[styles.shelfPlankEdge, { backgroundColor: tema.shelfShadow }]} />
                  </View>
                </View>
              );
            })}
          </View>
        ) : (
          lista.map((item) => {
            const dias = calcularDias(item.quantidade, item.consumoDiario, item.diasParaEsgotar);
            const isCritico = dias <= diasAlerta;
            const corCat = CORES_CATEGORIA[item.categoria] || '#4F46E5';
            const progresso = dias === 999 ? 100 : Math.min(100, Math.round((dias / 14) * 100));

            return (
              <TouchableOpacity
                key={item.id}
                activeOpacity={0.9}
                onPress={() => setProdutoModalId(item.id)}
                onLongPress={() => removerProdutoDespensa(item.id, item.nome)}
                style={[
                  styles.productCard,
                  { backgroundColor: tema.card, borderColor: tema.border },
                  isCritico && styles.productCardAlert
                ]}
              >
                <View style={styles.productTopRow}>
                  <View style={{ flex: 1 }}>
                    <View style={styles.metaRow}>
                      <View style={[styles.catBadge, { backgroundColor: corCat + '18' }]}>
                        <Text style={[styles.catBadgeText, { color: corCat }]}>
                          {item.categoria.toUpperCase()}
                        </Text>
                      </View>
                      <Text style={styles.metaText}>Val: {item.validade}</Text>
                      <Text style={styles.metaText}>• {item.preco.toFixed(2)}€</Text>
                    </View>
                    <Text style={styles.productName}>{item.nome}</Text>
                  </View>

                  <View style={styles.qtyControls}>
                    <TouchableOpacity
                      style={[styles.qtyBtn, { backgroundColor: tema.accentBg }]}
                      onPress={() => alterarQuantidadeDespensa(item.id, -1)}
                    >
                      <Ionicons name="remove" size={16} color="#0F172A" />
                    </TouchableOpacity>

                    <View style={styles.qtyDisplay}>
                      <Text style={styles.qtyNum}>{item.quantidade}</Text>
                      <Text style={styles.qtyUnit}>{item.unidade}</Text>
                    </View>

                    <TouchableOpacity
                      style={[styles.qtyBtn, styles.qtyBtnPlus]}
                      onPress={() => alterarQuantidadeDespensa(item.id, 1)}
                    >
                      <Ionicons name="add" size={16} color="#FFFFFF" />
                    </TouchableOpacity>
                  </View>
                </View>

                <View style={[styles.runwayContainer, { borderTopColor: tema.accentBg }]}>
                  <View style={styles.runwayHeader}>
                    <Text style={[styles.runwayText, isCritico && { color: '#DC2626', fontWeight: '700' }]}>
                      {dias === 0
                        ? 'STOCK ESGOTADO'
                        : dias === 999
                        ? 'Consumo ainda não calculado'
                        : `Autonomia estimada: ${dias} ${dias === 1 ? 'dia' : 'dias'}`}
                    </Text>
                    <Text style={styles.consumoRate}>{item.consumoDiario} {item.unidade}/dia</Text>
                  </View>
                  <View style={[styles.progressTrack, { backgroundColor: tema.accentBg }]}>
                    <View
                      style={[
                        styles.progressFill,
                        {
                          width: `${progresso}%`,
                          backgroundColor: isCritico ? '#EF4444' : '#10B981'
                        }
                      ]}
                    />
                  </View>
                </View>
              </TouchableOpacity>
            );
          })
        )}

        <Text style={styles.hintFooter}>
          Toca numa embalagem para ver detalhes • Usa - / + para registar consumo em tempo real.
        </Text>
      </ScrollView>
    );
  };

  // --- ABA 2: COMPRAS ---
  const renderCompras = () => (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
      <View style={styles.headerRow}>
        <View>
          <Text style={styles.brandTag}>GESTÃO DE COMPRAS</Text>
          <Text style={styles.pageTitle}>Nova Compra</Text>
        </View>
        <TouchableOpacity style={styles.addCompraBtn} onPress={() => setModalVisivel(true)}>
          <Ionicons name="add-circle" size={18} color="#FFFFFF" />
          <Text style={styles.addCompraBtnText}>Adicionar</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.cartSummaryCard}>
        <View style={styles.cartSummaryTop}>
          <View>
            <Text style={styles.summaryLabel}>TOTAL DO CARRINHO ATUAL</Text>
            <Text style={styles.summaryValue}>{totalCarrinho.toFixed(2)}€</Text>
          </View>
          <View style={styles.itemsCountBadge}>
            <Text style={styles.itemsCountText}>{carrinho.length} itens</Text>
          </View>
        </View>

        {ultimaCompra && (
          <View style={styles.comparisonBox}>
            <Ionicons
              name={diferencaUltima > 0 ? 'trending-up' : 'trending-down'}
              size={16}
              color={diferencaUltima > 0 ? '#FDE047' : '#86EFAC'}
            />
            <Text style={styles.comparisonText}>
              Última compra: {ultimaCompra.total.toFixed(2)}€ •{' '}
              {totalCarrinho === 0
                ? 'Adiciona itens para comparar'
                : diferencaUltima >= 0
                ? `+${diferencaUltima.toFixed(2)}€ (+${percentagemDiff}%)`
                : `${diferencaUltima.toFixed(2)}€ (${percentagemDiff}%)`}
            </Text>
          </View>
        )}

        <TouchableOpacity
          style={[styles.finishBtn, carrinho.length === 0 && { opacity: 0.45 }]}
          disabled={carrinho.length === 0}
          onPress={finalizarCompra}
        >
          <Ionicons name="checkmark-done-circle" size={18} color="#4F46E5" />
          <Text style={styles.finishBtnText}>Finalizar e Enviar para Despensa</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.sectionTitle}>No Carrinho ({carrinho.length})</Text>
      {carrinho.length === 0 ? (
        <View style={[styles.emptyBox, { backgroundColor: tema.card, borderColor: tema.border }]}>
          <Ionicons name="cart-outline" size={32} color="#94A3B8" />
          <Text style={styles.emptyTitle}>Carrinho Vazio</Text>
          <Text style={styles.emptySub}>
            Usa o botão "Adicionar" acima ou escolhe uma sugestão de rutura abaixo.
          </Text>
        </View>
      ) : (
        carrinho.map((item) => (
          <View
            key={item.id}
            style={[styles.shoppingCard, { backgroundColor: tema.card, borderColor: tema.border }]}
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.productName}>{item.nome}</Text>
              <Text style={styles.metaText}>
                {item.quantidade} {item.unidade} × {item.preco.toFixed(2)}€ ={' '}
                <Text style={{ fontWeight: '800', color: '#0F172A' }}>
                  {(item.quantidade * item.preco).toFixed(2)}€
                </Text>
              </Text>
            </View>
            <TouchableOpacity
              style={styles.removeCartBtn}
              onPress={() => removerDoCarrinho(item.id)}
            >
              <Ionicons name="trash-outline" size={18} color="#DC2626" />
            </TouchableOpacity>
          </View>
        ))
      )}

      {criticos.length > 0 && (
        <>
          <Text style={styles.sectionTitle}>Sugestões por Rutura (Despensa)</Text>
          {criticos.map((item) => {
            const dias = calcularDias(item.quantidade, item.consumoDiario, item.diasParaEsgotar);
            return (
              <View
                key={item.id}
                style={[styles.shoppingCard, { backgroundColor: tema.card, borderColor: tema.border }]}
              >
                <View style={{ flex: 1 }}>
                  <View style={styles.priorityTag}>
                    <Text style={styles.priorityTagText}>
                      {dias === 0 ? 'ESGOTADO' : `ACABA EM ${dias}D`}
                    </Text>
                  </View>
                  <Text style={styles.productName}>{item.nome}</Text>
                  <Text style={styles.metaText}>
                    Ref: {item.preco.toFixed(2)}€/{item.unidade}
                  </Text>
                </View>
                <TouchableOpacity
                  style={styles.restockBtn}
                  onPress={() => adicionarSugestaoAoCarrinho(item)}
                >
                  <Text style={styles.restockBtnText}>+ Carrinho ({reposicaoAuto})</Text>
                </TouchableOpacity>
              </View>
            );
          })}
        </>
      )}

      <Text style={styles.sectionTitle}>Histórico de Compras</Text>
      {historicoCompras.length === 0 ? (
        <Text style={styles.metaText}>Ainda não existem compras registadas.</Text>
      ) : (
        historicoCompras.map((hist, index) => {
          const anterior = historicoCompras[index + 1];
          const diff = anterior ? hist.total - anterior.total : null;
          return (
            <View
              key={hist.id}
              style={[styles.historyCard, { backgroundColor: tema.card, borderColor: tema.border }]}
            >
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Text style={styles.historyDate}>{hist.data}</Text>
                  <Text style={styles.metaText}>• {hist.numItens} itens</Text>
                </View>
                <Text style={styles.historyResume} numberOfLines={1}>
                  {hist.resumo}
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={styles.historyTotal}>{hist.total.toFixed(2)}€</Text>
                {diff !== null && (
                  <Text style={[styles.historyDiff, { color: diff > 0 ? '#DC2626' : '#10B981' }]}>
                    {diff > 0 ? `+${diff.toFixed(2)}€` : `${diff.toFixed(2)}€`}
                  </Text>
                )}
              </View>
            </View>
          );
        })
      )}
    </ScrollView>
  );

  // --- ABA 3: ESTATÍSTICAS ---
  const renderEstatisticas = () => {
    const gastosPorCat = produtos.reduce((acc, p) => {
      acc[p.categoria] = (acc[p.categoria] || 0) + p.quantidade * p.preco;
      return acc;
    }, {});

    const mediaCompras =
      historicoCompras.length > 0
        ? historicoCompras.reduce((acc, h) => acc + h.total, 0) / historicoCompras.length
        : 0;

    return (
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <Text style={styles.brandTag}>ANÁLISE DE CONSUMO</Text>
        <Text style={styles.pageTitle}>Estatísticas</Text>
        <Text style={styles.pageSubtitle}>Métricas financeiras e eficiência do agregado</Text>

        <View style={styles.heroStatsCard}>
          <Text style={styles.heroStatsLabel}>VALOR ATUAL EM DESPENSA</Text>
          <Text style={styles.heroStatsValue}>{valorTotalStock.toFixed(2)}€</Text>
          <View style={styles.heroDivider} />
          <View style={styles.heroSubRow}>
            <View>
              <Text style={styles.heroSubLabel}>Custo Diário</Text>
              <Text style={styles.heroSubValue}>{custoDiarioEstimado.toFixed(2)}€</Text>
            </View>
            <View>
              <Text style={styles.heroSubLabel}>Por Pessoa</Text>
              <Text style={styles.heroSubValue}>
                {(custoDiarioEstimado / numPessoas).toFixed(2)}€
              </Text>
            </View>
            <View>
              <Text style={styles.heroSubLabel}>Média/Compra</Text>
              <Text style={styles.heroSubValue}>{mediaCompras.toFixed(2)}€</Text>
            </View>
          </View>
        </View>

        <Text style={styles.sectionTitle}>Capital Alocado por Categoria</Text>
        <View style={[styles.chartCard, { backgroundColor: tema.card, borderColor: tema.border }]}>
          {Object.keys(gastosPorCat).length === 0 ? (
            <Text style={styles.metaText}>Adiciona produtos para ver a distribuição.</Text>
          ) : (
            Object.entries(gastosPorCat).map(([cat, val]) => {
              const percentagem = valorTotalStock > 0 ? Math.round((val / valorTotalStock) * 100) : 0;
              const cor = CORES_CATEGORIA[cat] || '#4F46E5';
              return (
                <View key={cat} style={styles.barRow}>
                  <View style={styles.barHeader}>
                    <Text style={styles.barLabel}>{cat}</Text>
                    <Text style={styles.barValue}>
                      {val.toFixed(2)}€ ({percentagem}%)
                    </Text>
                  </View>
                  <View style={[styles.progressTrack, { backgroundColor: tema.accentBg }]}>
                    <View style={[styles.progressFill, { width: `${percentagem}%`, backgroundColor: cor }]} />
                  </View>
                </View>
              );
            })
          )}
        </View>
      </ScrollView>
    );
  };

  // --- ABA 4: CONFIGURAÇÕES ---
  const renderConfiguracoes = () => (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
      <Text style={styles.brandTag}>SISTEMA & CONTA</Text>
      <Text style={styles.pageTitle}>Configurações</Text>
      <Text style={styles.pageSubtitle}>Sessão ativa: {utilizador?.email}</Text>

      <Text style={styles.sectionTitle}>Aparência & Cor de Fundo</Text>
      <View style={[styles.settingsGroup, { backgroundColor: tema.card, borderColor: tema.border }]}>
        <Text style={styles.settingLabel}>Tema de Fundo da Aplicação</Text>
        <View style={styles.themeGrid}>
          {Object.values(TEMAS_FUNDO).map((t) => {
            const ativo = temaId === t.id;
            return (
              <TouchableOpacity
                key={t.id}
                style={[
                  styles.themeCard,
                  { backgroundColor: t.bg, borderColor: ativo ? '#4F46E5' : t.border },
                  ativo && { borderWidth: 2 }
                ]}
                onPress={() => setTemaId(t.id)}
              >
                <View style={[styles.themeDot, { backgroundColor: ativo ? '#4F46E5' : t.border }]} />
                <Text style={[styles.themeName, ativo && { color: '#4F46E5', fontWeight: '800' }]}>
                  {t.nome}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <Text style={styles.sectionTitle}>Agregado & Servidor</Text>
      <View style={[styles.settingsGroup, { backgroundColor: tema.card, borderColor: tema.border }]}>
        <View style={styles.settingItem}>
          <Text style={styles.settingLabel}>Nome do Espaço</Text>
          <TextInput
            style={[styles.inlineInput, { backgroundColor: tema.bg, borderColor: tema.border }]}
            value={nomeCasa}
            onChangeText={setNomeCasa}
          />
        </View>
        <View style={[styles.settingDivider, { backgroundColor: tema.accentBg }]} />
        <View style={styles.settingItem}>
          <Text style={styles.settingLabel}>Endereço do Servidor API</Text>
          <TextInput
            style={[styles.inlineInput, { backgroundColor: tema.bg, borderColor: tema.border }]}
            value={apiUrl}
            onChangeText={(v) => {
              setApiUrl(v);
              guardarLocal('pm_api_url', v);
            }}
            autoCapitalize="none"
          />
        </View>
        <View style={[styles.settingDivider, { backgroundColor: tema.accentBg }]} />
        <View style={styles.settingItemRow}>
          <View>
            <Text style={styles.settingLabel}>Número de Pessoas</Text>
            <Text style={styles.settingDesc}>Cálculo de custo per capita</Text>
          </View>
          <View style={styles.stepper}>
            <TouchableOpacity
              style={styles.stepperBtn}
              onPress={() => setNumPessoas(Math.max(1, numPessoas - 1))}
            >
              <Text style={styles.stepperBtnText}>−</Text>
            </TouchableOpacity>
            <Text style={styles.stepperVal}>{numPessoas}</Text>
            <TouchableOpacity
              style={styles.stepperBtn}
              onPress={() => setNumPessoas(numPessoas + 1)}
            >
              <Text style={styles.stepperBtnText}>+</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      <Text style={styles.sectionTitle}>Motor de Alertas</Text>
      <View style={[styles.settingsGroup, { backgroundColor: tema.card, borderColor: tema.border }]}>
        <View style={styles.settingItem}>
          <Text style={styles.settingLabel}>Antecedência de Alerta de Rutura</Text>
          <View style={styles.segmentedRow}>
            {[2, 3, 5, 7].map((d) => (
              <TouchableOpacity
                key={d}
                style={[
                  styles.segmentBtn,
                  { backgroundColor: tema.accentBg },
                  diasAlerta === d && styles.segmentBtnActive
                ]}
                onPress={() => setDiasAlerta(d)}
              >
                <Text style={[styles.segmentText, diasAlerta === d && styles.segmentTextActive]}>
                  {d} dias
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={[styles.settingDivider, { backgroundColor: tema.accentBg }]} />

        <View style={styles.settingItemRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.settingLabel}>Alertas de Rutura</Text>
            <Text style={styles.settingDesc}>Destacar itens abaixo do limite</Text>
          </View>
          <Switch
            value={alertaRutura}
            onValueChange={setAlertaRutura}
            trackColor={{ false: '#CBD5E1', true: '#4F46E5' }}
            thumbColor="#FFFFFF"
          />
        </View>

        <View style={[styles.settingDivider, { backgroundColor: tema.accentBg }]} />

        <View style={styles.settingItemRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.settingLabel}>Alertas de Validade</Text>
            <Text style={styles.settingDesc}>Avisar 48h antes de expirar</Text>
          </View>
          <Switch
            value={alertaValidade}
            onValueChange={setAlertaValidade}
            trackColor={{ false: '#CBD5E1', true: '#4F46E5' }}
            thumbColor="#FFFFFF"
          />
        </View>
      </View>

      <TouchableOpacity style={styles.logoutBtn} onPress={terminarSessao}>
        <Ionicons name="log-out-outline" size={18} color="#DC2626" />
        <Text style={styles.logoutBtnText}>Terminar Sessão ({utilizador?.nome})</Text>
      </TouchableOpacity>
    </ScrollView>
  );

  const produtoAtivoModal = produtos.find((p) => p.id === produtoModalId);
  const badgeCompras = carrinho.length || criticos.length;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: tema.bg }]}>
      <StatusBar barStyle="dark-content" backgroundColor={tema.bg} />

      <View style={{ flex: 1 }}>
        {abaAtiva === 'despensa' && renderDespensa()}
        {abaAtiva === 'compras' && renderCompras()}
        {abaAtiva === 'estatisticas' && renderEstatisticas()}
        {abaAtiva === 'config' && renderConfiguracoes()}
      </View>

      {/* --- NOVA BARRA DE NAVEGAÇÃO (DESPENSA NO CENTRO COM CÍRCULO ELEVADO) --- */}
      <View style={styles.tabBarOuter}>
        <View style={[styles.tabBar, { backgroundColor: tema.card }]}>
          {/* ESQUERDA: COMPRAS */}
          <View style={styles.tabLeftZone}>
            <TouchableOpacity
              activeOpacity={0.75}
              style={[styles.sideTabBtn, abaAtiva === 'compras' && styles.sideTabBtnActive]}
              onPress={() => setAbaAtiva('compras')}
            >
              <View style={{ position: 'relative' }}>
                <Ionicons
                  name={abaAtiva === 'compras' ? 'bag-handle' : 'bag-handle-outline'}
                  size={21}
                  color={abaAtiva === 'compras' ? '#4F46E5' : '#475569'}
                />
                {badgeCompras > 0 && (
                  <View style={styles.tabBadge}>
                    <Text style={styles.tabBadgeText}>{badgeCompras}</Text>
                  </View>
                )}
              </View>
              <Text style={[styles.sideTabLabel, abaAtiva === 'compras' && styles.sideTabLabelActive]}>
                Compras
              </Text>
            </TouchableOpacity>
          </View>

          {/* CENTRO: DESPENSA (CÍRCULO AZUL ELEVADO COM ARMÁRIO DE 2 PORTAS) */}
          <View style={styles.tabCenterZone}>
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => setAbaAtiva('despensa')}
              style={[
                styles.centerPantryCircle,
                abaAtiva === 'despensa' && styles.centerPantryCircleActive
              ]}
            >
              {/* Ícone vetorial de armário/despensa de duas portas igual ao desenho */}
              <View style={styles.pantryDoorsIcon}>
                <View style={styles.pantryDoorLeft}>
                  <View style={styles.pantryDoorHandle} />
                </View>
                <View style={styles.pantryDoorRight}>
                  <View style={styles.pantryDoorHandle} />
                </View>
              </View>
            </TouchableOpacity>
          </View>

          {/* DIREITA: ESTATÍSTICAS E CONFIGURAÇÕES */}
          <View style={styles.tabRightZone}>
            <TouchableOpacity
              activeOpacity={0.75}
              style={[styles.sideTabBtn, abaAtiva === 'estatisticas' && styles.sideTabBtnActive]}
              onPress={() => setAbaAtiva('estatisticas')}
            >
              <Ionicons
                name={abaAtiva === 'estatisticas' ? 'stats-chart' : 'stats-chart-outline'}
                size={20}
                color={abaAtiva === 'estatisticas' ? '#4F46E5' : '#475569'}
              />
              <Text style={[styles.sideTabLabel, abaAtiva === 'estatisticas' && styles.sideTabLabelActive]}>
                Gráficos
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.75}
              style={[styles.sideTabBtn, abaAtiva === 'config' && styles.sideTabBtnActive]}
              onPress={() => setAbaAtiva('config')}
            >
              <Ionicons
                name={abaAtiva === 'config' ? 'options' : 'options-outline'}
                size={21}
                color={abaAtiva === 'config' ? '#4F46E5' : '#475569'}
              />
              <Text style={[styles.sideTabLabel, abaAtiva === 'config' && styles.sideTabLabelActive]}>
                Config.
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* MODAL DE DETALHES DO PRODUTO NA PRATELEIRA */}
      <Modal visible={Boolean(produtoAtivoModal)} animationType="fade" transparent>
        <View style={styles.modalOverlay}>
          {produtoAtivoModal && (() => {
            const dias = calcularDias(
              produtoAtivoModal.quantidade,
              produtoAtivoModal.consumoDiario,
              produtoAtivoModal.diasParaEsgotar
            );
            const corCat = CORES_CATEGORIA[produtoAtivoModal.categoria] || '#4F46E5';
            const isCritico = dias <= diasAlerta;

            return (
              <View style={[styles.modalSheet, { backgroundColor: tema.card }]}>
                <View style={styles.modalHeader}>
                  <View style={[styles.catBadge, { backgroundColor: corCat + '18' }]}>
                    <Text style={[styles.catBadgeText, { color: corCat }]}>
                      {produtoAtivoModal.categoria.toUpperCase()}
                    </Text>
                  </View>
                  <TouchableOpacity onPress={() => setProdutoModalId(null)}>
                    <Ionicons name="close-circle" size={26} color="#94A3B8" />
                  </TouchableOpacity>
                </View>

                <Text style={styles.detailTitle}>{produtoAtivoModal.nome}</Text>
                <Text style={styles.metaText}>
                  Validade: {produtoAtivoModal.validade} • Preço unit.: {produtoAtivoModal.preco.toFixed(2)}€
                </Text>

                <View style={[styles.detailMetricsBox, { backgroundColor: tema.bg, borderColor: tema.border }]}>
                  <View style={styles.detailMetricCol}>
                    <Text style={styles.detailMetricLabel}>EM STOCK</Text>
                    <Text style={styles.detailMetricValue}>
                      {produtoAtivoModal.quantidade} {produtoAtivoModal.unidade}
                    </Text>
                  </View>
                  <View style={[styles.detailDividerV, { backgroundColor: tema.border }]} />
                  <View style={styles.detailMetricCol}>
                    <Text style={styles.detailMetricLabel}>AUTONOMIA</Text>
                    <Text style={[styles.detailMetricValue, isCritico && { color: '#DC2626' }]}>
                      {dias === 0 ? 'Esgotado' : dias === 999 ? 'N/D' : `${dias} dias`}
                    </Text>
                  </View>
                  <View style={[styles.detailDividerV, { backgroundColor: tema.border }]} />
                  <View style={styles.detailMetricCol}>
                    <Text style={styles.detailMetricLabel}>CONSUMO/DIA</Text>
                    <Text style={styles.detailMetricValue}>
                      {produtoAtivoModal.consumoDiario} {produtoAtivoModal.unidade}
                    </Text>
                  </View>
                </View>

                <Text style={styles.fieldLabel}>Registar Movimento Rápido</Text>
                <View style={styles.detailActionsRow}>
                  <TouchableOpacity
                    style={[styles.detailActionBtn, { backgroundColor: '#FEF2F2', borderColor: '#FECACA' }]}
                    onPress={() => alterarQuantidadeDespensa(produtoAtivoModal.id, -1)}
                  >
                    <Text style={{ color: '#DC2626', fontWeight: '800', fontSize: 13 }}>− 1 {produtoAtivoModal.unidade}</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.detailActionBtn, { backgroundColor: '#FEF2F2', borderColor: '#FECACA' }]}
                    onPress={() => alterarQuantidadeDespensa(produtoAtivoModal.id, -0.5)}
                  >
                    <Text style={{ color: '#DC2626', fontWeight: '800', fontSize: 13 }}>− 0.5</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.detailActionBtn, { backgroundColor: '#EEF2FF', borderColor: '#C7D2FE' }]}
                    onPress={() => alterarQuantidadeDespensa(produtoAtivoModal.id, 1)}
                  >
                    <Text style={{ color: '#4F46E5', fontWeight: '800', fontSize: 13 }}>+ 1 {produtoAtivoModal.unidade}</Text>
                  </TouchableOpacity>
                </View>

                <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
                  <TouchableOpacity
                    style={[styles.submitBtn, { flex: 1, marginTop: 0, backgroundColor: '#10B981' }]}
                    onPress={() => {
                      adicionarSugestaoAoCarrinho(produtoAtivoModal);
                      setProdutoModalId(null);
                      notificar('Adicionado ao Carrinho', `${produtoAtivoModal.nome} (+${reposicaoAuto}) foi adicionado à lista de compras.`);
                    }}
                  >
                    <Text style={styles.submitBtnText}>+ Lista Compras</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.removeModalBtn]}
                    onPress={() => removerProdutoDespensa(produtoAtivoModal.id, produtoAtivoModal.nome)}
                  >
                    <Ionicons name="trash-outline" size={20} color="#DC2626" />
                  </TouchableOpacity>
                </View>
              </View>
            );
          })()}
        </View>
      </Modal>

      {/* MODAL DE ADICIONAR AO CARRINHO */}
      <Modal visible={modalVisivel} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalSheet, { backgroundColor: tema.card }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Adicionar à Compra</Text>
              <TouchableOpacity onPress={() => setModalVisivel(false)}>
                <Ionicons name="close-circle" size={26} color="#94A3B8" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={styles.fieldLabel}>Nome do Produto *</Text>
              <TextInput
                style={[styles.input, { backgroundColor: tema.bg, borderColor: tema.border }]}
                placeholder="Ex: Leite Meio-Gordo, Ovos M..."
                placeholderTextColor="#94A3B8"
                value={novoNome}
                onChangeText={setNovoNome}
              />

              <Text style={styles.fieldLabel}>Categoria</Text>
              <View style={styles.pillGrid}>
                {CATEGORIAS.map((cat) => (
                  <TouchableOpacity
                    key={cat}
                    style={[
                      styles.selectPill,
                      { backgroundColor: tema.bg, borderColor: tema.border },
                      novaCategoria === cat && {
                        backgroundColor: CORES_CATEGORIA[cat],
                        borderColor: CORES_CATEGORIA[cat]
                      }
                    ]}
                    onPress={() => setNovaCategoria(cat)}
                  >
                    <Text
                      style={[
                        styles.selectPillText,
                        novaCategoria === cat && { color: '#FFFFFF' }
                      ]}
                    >
                      {cat}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <View style={styles.twoCol}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>Quantidade *</Text>
                  <TextInput
                    style={[styles.input, { backgroundColor: tema.bg, borderColor: tema.border }]}
                    keyboardType="numeric"
                    value={novaQuantidade}
                    onChangeText={setNovaQuantidade}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>Preço Unitário (€)</Text>
                  <TextInput
                    style={[styles.input, { backgroundColor: tema.bg, borderColor: tema.border }]}
                    placeholder="0.00"
                    placeholderTextColor="#94A3B8"
                    keyboardType="numeric"
                    value={novoPreco}
                    onChangeText={setNovoPreco}
                  />
                </View>
              </View>

              <Text style={styles.fieldLabel}>Unidade de Medida</Text>
              <View style={styles.pillGrid}>
                {UNIDADES.map((un) => (
                  <TouchableOpacity
                    key={un}
                    style={[
                      styles.selectPill,
                      { backgroundColor: tema.bg, borderColor: tema.border },
                      novaUnidade === un && styles.selectPillActive
                    ]}
                    onPress={() => setNovaUnidade(un)}
                  >
                    <Text
                      style={[
                        styles.selectPillText,
                        novaUnidade === un && { color: '#FFFFFF' }
                      ]}
                    >
                      {un}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <View style={styles.twoCol}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>Validade (AAAA-MM-DD)</Text>
                  <TextInput
                    style={[styles.input, { backgroundColor: tema.bg, borderColor: tema.border }]}
                    value={novaValidade}
                    onChangeText={setNovaValidade}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>Consumo Diário Est.</Text>
                  <TextInput
                    style={[styles.input, { backgroundColor: tema.bg, borderColor: tema.border }]}
                    keyboardType="numeric"
                    value={novoConsumo}
                    onChangeText={setNovoConsumo}
                  />
                </View>
              </View>

              <TouchableOpacity style={styles.submitBtn} onPress={adicionarManualAoCarrinho}>
                <Text style={styles.submitBtnText}>Adicionar ao Carrinho</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  authCard: { borderRadius: 24, padding: 26, borderWidth: 1, maxWidth: 440, width: '100%', alignSelf: 'center' },
  authErrorBox: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#FEF2F2', borderColor: '#FECACA', borderWidth: 1, padding: 12, borderRadius: 12, marginBottom: 14 },
  authErrorText: { color: '#DC2626', fontSize: 12, fontWeight: '600', flex: 1 },
  scrollContent: { padding: 20, paddingTop: 42, paddingBottom: 125 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 18 },
  brandTag: { fontSize: 11, fontWeight: '800', color: '#4F46E5', letterSpacing: 1.2, marginBottom: 2 },
  pageTitle: { fontSize: 25, fontWeight: '800', color: '#0F172A', letterSpacing: -0.5 },
  pageSubtitle: { fontSize: 13, color: '#64748B', marginBottom: 20, marginTop: 2 },
  viewSwitchBox: { flexDirection: 'row', borderRadius: 12, borderWidth: 1, padding: 3 },
  viewSwitchBtn: { paddingHorizontal: 9, paddingVertical: 6, borderRadius: 9 },
  viewSwitchBtnActive: { backgroundColor: '#4F46E5' },
  sortPill: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 11, paddingVertical: 8, borderRadius: 12, borderWidth: 1 },
  sortPillText: { color: '#4F46E5', fontSize: 12, fontWeight: '700' },
  kpiRow: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  kpiCard: { flex: 1, borderRadius: 16, padding: 14, borderWidth: 1, elevation: 1 },
  kpiCardAlert: { backgroundColor: '#FEF2F2', borderColor: '#FECACA' },
  kpiLabel: { fontSize: 10, fontWeight: '700', color: '#64748B', letterSpacing: 0.5 },
  kpiValue: { fontSize: 20, fontWeight: '800', color: '#0F172A', marginTop: 4 },
  searchBox: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10, borderWidth: 1, marginBottom: 14 },
  searchInput: { flex: 1, fontSize: 14, color: '#0F172A' },
  chipsRow: { marginBottom: 16 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 12, marginRight: 8, borderWidth: 1 },
  chipAtivo: { backgroundColor: '#0F172A', borderColor: '#0F172A' },
  chipText: { color: '#475569', fontSize: 12, fontWeight: '600' },
  chipTextAtivo: { color: '#FFFFFF', fontWeight: '700' },

  // --- ESTILOS DAS PRATELEIRAS ---
  cupboardFrame: { gap: 18 },
  shelfUnit: {
    borderRadius: 20,
    borderWidth: 1,
    paddingTop: 14,
    overflow: 'hidden',
    elevation: 2,
    shadowColor: '#0F172A',
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 }
  },
  shelfHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginBottom: 14
  },
  shelfTitleGroup: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  shelfIconPill: { width: 28, height: 28, borderRadius: 8, justifyContent: 'center', alignItems: 'center' },
  shelfCategoryTitle: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  shelfCountPill: { backgroundColor: 'rgba(15,23,42,0.08)', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 8 },
  shelfCountText: { fontSize: 11, fontWeight: '800', color: '#334155' },
  shelfValueText: { fontSize: 13, fontWeight: '800', color: '#475569' },
  shelfItemsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 12,
    gap: 12,
    justifyContent: 'flex-start',
    paddingBottom: 6
  },
  shelfSlot: {
    width: '30%',
    minWidth: 92,
    maxWidth: 125,
    alignItems: 'center',
    marginBottom: 4
  },
  packageTouchArea: {
    width: '100%',
    alignItems: 'center',
    position: 'relative',
    paddingTop: 6
  },
  shelfQtyBadge: {
    position: 'absolute',
    top: 0,
    right: 4,
    zIndex: 10,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 8
  },
  shelfQtyBadgeText: { color: '#FFFFFF', fontSize: 10, fontWeight: '800' },
  shelfAlertDot: {
    position: 'absolute',
    top: 0,
    left: 6,
    zIndex: 10,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#EF4444',
    justifyContent: 'center',
    alignItems: 'center'
  },
  pkgWrapper: {
    height: 76,
    justifyContent: 'flex-end',
    alignItems: 'center',
    marginBottom: 6
  },
  pkgLiquidFill: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0
  },
  cartonCap: { width: 12, height: 5, borderTopLeftRadius: 2, borderTopRightRadius: 2, alignSelf: 'flex-end', marginRight: 10 },
  cartonTopFold: { width: 44, height: 8, backgroundColor: '#FFFFFF', borderTopWidth: 2, borderLeftWidth: 2, borderRightWidth: 2, borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  cartonBody: { width: 46, height: 56, backgroundColor: '#FFFFFF', borderWidth: 2, borderBottomLeftRadius: 6, borderBottomRightRadius: 6, justifyContent: 'center', alignItems: 'center', overflow: 'hidden' },
  pkgCodeText: { fontSize: 9, fontWeight: '800', color: '#64748B', marginTop: 2 },
  jarLid: { width: 38, height: 8, borderRadius: 3, marginBottom: 1 },
  jarBody: { width: 48, height: 58, backgroundColor: '#FFFFFF', borderWidth: 2, borderRadius: 12, justifyContent: 'center', alignItems: 'center', overflow: 'hidden' },
  sprayNozzle: { width: 22, height: 6, borderRadius: 3, marginLeft: 6 },
  sprayNeck: { width: 14, height: 8 },
  sprayBody: { width: 46, height: 54, backgroundColor: '#FFFFFF', borderWidth: 2, borderTopLeftRadius: 14, borderTopRightRadius: 14, borderBottomLeftRadius: 8, borderBottomRightRadius: 8, justifyContent: 'center', alignItems: 'center', overflow: 'hidden' },
  crateBody: { width: 58, height: 50, backgroundColor: '#FFFFFF', borderWidth: 2, borderRadius: 10, justifyContent: 'center', alignItems: 'center', overflow: 'hidden' },
  crateSlat: { position: 'absolute', bottom: 10, left: 0, right: 0, height: 4 },
  trayBody: { width: 60, height: 42, backgroundColor: '#FFFFFF', borderWidth: 2, borderRadius: 12, justifyContent: 'center', alignItems: 'center', overflow: 'hidden' },

  shelfItemName: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
    textAlign: 'center',
    lineHeight: 15,
    minHeight: 30
  },
  shelfItemDays: {
    fontSize: 10,
    fontWeight: '600',
    color: '#64748B',
    marginTop: 1
  },
  shelfMiniControls: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 9,
    borderWidth: 1,
    marginTop: 5,
    overflow: 'hidden'
  },
  shelfMiniBtn: {
    paddingHorizontal: 11,
    paddingVertical: 5
  },
  shelfMiniDivider: {
    width: 1,
    height: 14
  },
  shelfPlank: {
    height: 12,
    width: '100%',
    marginTop: 4,
    justifyContent: 'flex-end'
  },
  shelfPlankEdge: {
    height: 4,
    width: '100%'
  },

  // --- LISTA RÁPIDA ---
  productCard: { borderRadius: 18, padding: 16, marginBottom: 12, borderWidth: 1, elevation: 1 },
  productCardAlert: { borderColor: '#FCA5A5', backgroundColor: '#FFFBFB' },
  productTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6, flexWrap: 'wrap' },
  catBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  catBadgeText: { fontSize: 10, fontWeight: '800', letterSpacing: 0.4 },
  metaText: { fontSize: 11, color: '#64748B', fontWeight: '500' },
  productName: { fontSize: 16, fontWeight: '700', color: '#0F172A' },
  qtyControls: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  qtyBtn: { width: 32, height: 32, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  qtyBtnPlus: { backgroundColor: '#4F46E5' },
  qtyDisplay: { alignItems: 'center', minWidth: 34 },
  qtyNum: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  qtyUnit: { fontSize: 10, color: '#64748B', fontWeight: '600' },
  runwayContainer: { marginTop: 14, paddingTop: 12, borderTopWidth: 1 },
  runwayHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  runwayText: { fontSize: 12, color: '#475569', fontWeight: '600' },
  consumoRate: { fontSize: 11, color: '#94A3B8', fontWeight: '600' },
  progressTrack: { height: 7, borderRadius: 4, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 4 },
  hintFooter: { textAlign: 'center', fontSize: 11, color: '#94A3B8', marginTop: 14 },

  // --- COMPRAS & OUTRAS ABAS ---
  addCompraBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#4F46E5', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 14 },
  addCompraBtnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 13 },
  cartSummaryCard: { backgroundColor: '#4F46E5', borderRadius: 22, padding: 20, marginBottom: 22 },
  cartSummaryTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  summaryLabel: { color: '#C7D2FE', fontSize: 10, fontWeight: '800', letterSpacing: 0.8 },
  summaryValue: { color: '#FFFFFF', fontSize: 32, fontWeight: '900', marginTop: 2 },
  itemsCountBadge: { backgroundColor: 'rgba(255,255,255,0.18)', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10 },
  itemsCountText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  comparisonBox: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: 'rgba(0,0,0,0.16)', padding: 10, borderRadius: 12, marginTop: 12 },
  comparisonText: { color: '#E0E7FF', fontSize: 12, fontWeight: '600', flex: 1 },
  finishBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#FFFFFF', paddingVertical: 13, borderRadius: 14, marginTop: 14 },
  finishBtnText: { color: '#4F46E5', fontWeight: '800', fontSize: 14 },
  shoppingCard: { borderRadius: 16, padding: 15, marginBottom: 10, flexDirection: 'row', alignItems: 'center', borderWidth: 1 },
  removeCartBtn: { padding: 8, backgroundColor: '#FEF2F2', borderRadius: 10 },
  priorityTag: { alignSelf: 'flex-start', backgroundColor: '#FEE2E2', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, marginBottom: 6 },
  priorityTagText: { color: '#DC2626', fontSize: 10, fontWeight: '800' },
  restockBtn: { backgroundColor: '#10B981', paddingHorizontal: 12, paddingVertical: 9, borderRadius: 12 },
  restockBtnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 12 },
  historyCard: { borderRadius: 16, padding: 15, marginBottom: 10, flexDirection: 'row', alignItems: 'center', borderWidth: 1 },
  historyDate: { fontSize: 14, fontWeight: '800', color: '#0F172A' },
  historyResume: { fontSize: 12, color: '#64748B', marginTop: 3 },
  historyTotal: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  historyDiff: { fontSize: 11, fontWeight: '700', marginTop: 2 },
  emptyBox: { borderRadius: 18, padding: 28, alignItems: 'center', borderWidth: 1, marginBottom: 16 },
  emptyTitle: { fontSize: 16, fontWeight: '800', color: '#0F172A', marginTop: 8 },
  emptySub: { fontSize: 12, color: '#64748B', textAlign: 'center', marginTop: 4 },
  heroStatsCard: { backgroundColor: '#0EA5E9', borderRadius: 22, padding: 22, marginBottom: 24 },
  heroStatsLabel: { color: '#E0F2FE', fontSize: 11, fontWeight: '800', letterSpacing: 1 },
  heroStatsValue: { color: '#FFFFFF', fontSize: 38, fontWeight: '900', marginVertical: 6 },
  heroDivider: { height: 1, backgroundColor: 'rgba(255,255,255,0.25)', marginVertical: 12 },
  heroSubRow: { flexDirection: 'row', justifyContent: 'space-between' },
  heroSubLabel: { color: '#E0F2FE', fontSize: 11, fontWeight: '600' },
  heroSubValue: { color: '#FFFFFF', fontSize: 16, fontWeight: '800', marginTop: 2 },
  sectionTitle: { fontSize: 13, fontWeight: '800', color: '#334155', marginBottom: 10, marginTop: 10, textTransform: 'uppercase', letterSpacing: 0.5 },
  chartCard: { borderRadius: 18, padding: 18, borderWidth: 1 },
  barRow: { marginBottom: 16 },
  barHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  barLabel: { color: '#0F172A', fontSize: 14, fontWeight: '700' },
  barValue: { color: '#64748B', fontSize: 13, fontWeight: '600' },
  settingsGroup: { borderRadius: 18, padding: 16, marginBottom: 18, borderWidth: 1 },
  themeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 12 },
  themeCard: { width: '47%', flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: 12, borderWidth: 1 },
  themeDot: { width: 12, height: 12, borderRadius: 6 },
  themeName: { fontSize: 13, fontWeight: '600', color: '#334155' },
  settingItem: { paddingVertical: 6 },
  settingItemRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 6 },
  settingLabel: { fontSize: 15, fontWeight: '700', color: '#0F172A' },
  settingDesc: { fontSize: 12, color: '#64748B', marginTop: 2 },
  settingDivider: { height: 1, marginVertical: 10 },
  inlineInput: { borderRadius: 10, padding: 10, marginTop: 8, borderWidth: 1, color: '#0F172A', fontWeight: '600' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepperBtn: { width: 32, height: 32, borderRadius: 10, backgroundColor: '#EEF2FF', justifyContent: 'center', alignItems: 'center' },
  stepperBtnText: { color: '#4F46E5', fontSize: 18, fontWeight: '800' },
  stepperVal: { fontSize: 16, fontWeight: '800', color: '#0F172A', minWidth: 20, textAlign: 'center' },
  segmentedRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
  segmentBtn: { flex: 1, paddingVertical: 8, borderRadius: 10, alignItems: 'center' },
  segmentBtnActive: { backgroundColor: '#4F46E5' },
  segmentText: { fontSize: 12, fontWeight: '700', color: '#475569' },
  segmentTextActive: { color: '#FFFFFF' },
  logoutBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#FEF2F2', borderColor: '#FECACA', borderWidth: 1, padding: 15, borderRadius: 14, marginTop: 6 },
  logoutBtnText: { color: '#DC2626', fontWeight: '800', fontSize: 14 },

  // --- NOVA BARRA DE NAVEGAÇÃO (IGUAL AO DESENHO) ---
  tabBarOuter: {
    position: 'absolute',
    bottom: 16,
    left: 16,
    right: 16,
    overflow: 'visible',
    zIndex: 50
  },
  tabBar: {
    height: 62,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: '#4F46E5',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    overflow: 'visible',
    elevation: 12,
    shadowColor: '#312E81',
    shadowOpacity: 0.14,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 }
  },
  tabLeftZone: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center'
  },
  tabCenterZone: {
    width: 82,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'visible'
  },
  tabRightZone: {
    flex: 1.5,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around'
  },
  sideTabBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 12,
    gap: 2
  },
  sideTabBtnActive: {
    backgroundColor: '#EEF2FF'
  },
  sideTabLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748B'
  },
  sideTabLabelActive: {
    color: '#4F46E5',
    fontWeight: '800'
  },
  centerPantryCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#4F46E5',
    marginTop: -22,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: '#FFFFFF',
    elevation: 14,
    shadowColor: '#312E81',
    shadowOpacity: 0.28,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 }
  },
  centerPantryCircleActive: {
    backgroundColor: '#4338CA',
    transform: [{ scale: 1.04 }]
  },
  pantryDoorsIcon: {
    width: 30,
    height: 24,
    flexDirection: 'row',
    borderWidth: 2.4,
    borderColor: '#FFFFFF',
    borderRadius: 3
  },
  pantryDoorLeft: {
    flex: 1,
    borderRightWidth: 1.2,
    borderRightColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'flex-end',
    paddingRight: 2
  },
  pantryDoorRight: {
    flex: 1,
    borderLeftWidth: 1.2,
    borderLeftColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'flex-start',
    paddingLeft: 2
  },
  pantryDoorHandle: {
    width: 2,
    height: 5,
    backgroundColor: '#FFFFFF',
    borderRadius: 1
  },
  tabBadge: {
    position: 'absolute',
    top: -4,
    right: -8,
    backgroundColor: '#EF4444',
    minWidth: 15,
    height: 15,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 3
  },
  tabBadgeText: { color: '#FFFFFF', fontSize: 9, fontWeight: '800' },

  // --- MODAIS ---
  modalOverlay: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.55)', justifyContent: 'flex-end' },
  modalSheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, maxHeight: '88%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  modalTitle: { fontSize: 20, fontWeight: '800', color: '#0F172A' },
  detailTitle: { fontSize: 22, fontWeight: '800', color: '#0F172A', marginBottom: 4 },
  detailMetricsBox: { flexDirection: 'row', borderRadius: 16, borderWidth: 1, padding: 14, marginVertical: 16 },
  detailMetricCol: { flex: 1, alignItems: 'center' },
  detailMetricLabel: { fontSize: 10, fontWeight: '700', color: '#64748B', letterSpacing: 0.5 },
  detailMetricValue: { fontSize: 16, fontWeight: '800', color: '#0F172A', marginTop: 4 },
  detailDividerV: { width: 1 },
  detailActionsRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  detailActionBtn: { flex: 1, paddingVertical: 12, borderRadius: 12, borderWidth: 1, alignItems: 'center' },
  removeModalBtn: { width: 52, borderRadius: 14, backgroundColor: '#FEF2F2', borderColor: '#FECACA', borderWidth: 1, justifyContent: 'center', alignItems: 'center' },
  fieldLabel: { fontSize: 12, fontWeight: '700', color: '#334155', marginBottom: 6, marginTop: 6 },
  input: { color: '#0F172A', borderRadius: 12, padding: 13, marginBottom: 10, borderWidth: 1, fontSize: 14 },
  pillGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  selectPill: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10, borderWidth: 1 },
  selectPillActive: { backgroundColor: '#0F172A', borderColor: '#0F172A' },
  selectPillText: { fontSize: 12, fontWeight: '700', color: '#475569' },
  twoCol: { flexDirection: 'row', gap: 10 },
  submitBtn: { backgroundColor: '#4F46E5', padding: 16, borderRadius: 14, alignItems: 'center', marginTop: 14, marginBottom: 10 },
  submitBtnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 15 }
});