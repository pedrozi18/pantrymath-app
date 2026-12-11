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
  'Lacticínios': '#16A34A',
  'Mercearia': '#D97706',
  'Frescos': '#10B981',
  'Limpeza': '#0EA5E9',
  'Bebidas': '#EC4899',
  'Talho': '#DC2626'
};

const TEMAS_FUNDO = {
  bege: {
    id: 'bege',
    nome: 'Bege Claro',
    bg: '#F5EFE6',
    card: '#FFFFFF',
    border: '#E6DCCF',
    accentBg: '#EDE4D7'
  },
  branco: {
    id: 'branco',
    nome: 'Branco Puro',
    bg: '#F8FAFC',
    card: '#FFFFFF',
    border: '#E2E8F0',
    accentBg: '#F1F5F9'
  },
  menta: {
    id: 'menta',
    nome: 'Menta Suave',
    bg: '#F0FDF4',
    card: '#FFFFFF',
    border: '#D1FAE5',
    accentBg: '#DCFCE7'
  },
  lavanda: {
    id: 'lavanda',
    nome: 'Lavanda',
    bg: '#F5F3FF',
    card: '#FFFFFF',
    border: '#E9D5FF',
    accentBg: '#EDE9FE'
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

  // Estado da Despensa 3D e Pop-up de Categoria
  const [pesquisa, setPesquisa] = useState('');
  const [categoriaModal, setCategoriaModal] = useState(null); // string | null

  // Dados Sincronizados com o Backend
  const [produtos, setProdutos] = useState([]);
  const [carrinho, setCarrinho] = useState([]);
  const [historicoCompras, setHistoricoCompras] = useState([]);
  const [carregandoDados, setCarregandoDados] = useState(false);

  // Configurações
  const [nomeCasa, setNomeCasa] = useState('Despensa Principal');
  const [numPessoas, setNumPessoas] = useState(2);
  const [diasAlerta, setDiasAlerta] = useState(3);
  const [alertaValidade, setAlertaValidade] = useState(true);
  const [alertaRutura, setAlertaRutura] = useState(true);
  const [reposicaoAuto, setReposicaoAuto] = useState(4);

  // Modal de Adicionar ao Carrinho (apenas na aba Compras)
  const [modalVisivel, setModalVisivel] = useState(false);
  const [novoNome, setNovoNome] = useState('');
  const [novaCategoria, setNovaCategoria] = useState('Lacticínios');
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

  // --- MOTOR PANTRYMATH (APENAS CONSUMO NA DESPENSA) ---
  const calcularDias = (qtd, consumo, diasBackend = null) => {
    if (qtd <= 0) return 0;
    if (diasBackend !== null && diasBackend !== undefined) return Math.ceil(diasBackend);
    if (!consumo || consumo <= 0) return 999;
    return Math.ceil(qtd / consumo);
  };

  const consumirProdutoDespensa = async (id, quantidadeConsumir) => {
    const alvo = produtos.find((p) => p.id === id);
    if (!alvo || alvo.quantidade <= 0) return;

    const consumirQtd = Math.min(Math.abs(quantidadeConsumir), alvo.quantidade);
    if (consumirQtd <= 0) return;

    try {
      const res = await apiFetch(`/produtos/${id}/consumir`, {
        method: 'PUT',
        body: JSON.stringify({ quantidade_consumida: consumirQtd })
      });
      if (res?.produto) {
        const atualizado = mapearProdutoBackend(res.produto);
        setProdutos((atual) => atual.map((p) => (p.id === id ? atualizado : p)));
      }
    } catch (erro) {
      notificar('Erro ao registar consumo', erro.message);
    }
  };

  const removerProdutoDespensa = async (id, nome) => {
    const executarRemocao = async () => {
      try {
        await apiFetch(`/produtos/${id}`, { method: 'DELETE' });
        setProdutos((atual) => atual.filter((p) => p.id !== id));
      } catch (erro) {
        notificar('Erro ao eliminar', erro.message);
      }
    };

    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      if (window.confirm(`Eliminar "${nome}" da despensa?`)) {
        await executarRemocao();
      }
    } else {
      Alert.alert('Remover da Despensa', `Eliminar "${nome}" da despensa?`, [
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
        'Compra Guardada na Despensa',
        `Total de ${(res?.compra?.total || 0).toFixed(2)}€ registado e prateleiras atualizadas!`
      );
    } catch (erro) {
      notificar('Erro ao finalizar compra', erro.message);
    }
  };

  // --- ECRÃ DE LOGIN / REGISTO ---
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
              : 'Inicia sessão para abrir a tua despensa'}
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

  // --- RENDERIZAÇÃO DOS OBJETOS 3D DE CADA CATEGORIA NA PRATELEIRA ---
  const renderObjeto3DCategoria = (categoria) => {
    const itensCat = produtos.filter((p) => p.categoria === categoria);
    const totalItens = itensCat.length;
    const temCritico = itensCat.some(
      (p) => calcularDias(p.quantidade, p.consumoDiario, p.diasParaEsgotar) <= diasAlerta
    );
    const vazio = totalItens === 0;

    return (
      <TouchableOpacity
        key={categoria}
        activeOpacity={0.82}
        onPress={() => setCategoriaModal(categoria)}
        style={[styles.pantrySlot3D, vazio && { opacity: 0.62 }]}
      >
        {/* Contador de produtos naquela categoria */}
        <View
          style={[
            styles.slotCountBadge,
            { backgroundColor: vazio ? '#64748B' : temCritico ? '#DC2626' : '#0F172A' }
          ]}
        >
          <Text style={styles.slotCountBadgeText}>{totalItens}</Text>
        </View>

        {/* Sombra projetada na tábua de madeira */}
        <View style={styles.objFloorShadow} />

        {/* 1. LACTICÍNIOS -> PACOTE DE LEITE 3D (estilo Gresso/UHT da imagem) */}
        {categoria === 'Lacticínios' && (
          <View style={styles.obj3DStage}>
            {/* Tampa 3D */}
            <View style={styles.milkCap3D} />
            {/* Topo inclinado 3D */}
            <View style={styles.milkGable3D}>
              <View style={styles.milkGableFront} />
              <View style={styles.milkGableSide} />
            </View>
            {/* Corpo 3D com face frontal + face lateral direita em sombra */}
            <View style={styles.milkBox3D}>
              <View style={styles.milkFrontFace}>
                <View style={styles.milkBrandStripe}>
                  <Text style={styles.milkBrandText}>LEITE</Text>
                </View>
                <View style={styles.milkSplash} />
                <Ionicons name="water" size={16} color="#16A34A" />
              </View>
              <View style={styles.milkSideFace} />
            </View>
          </View>
        )}

        {/* 2. FRESCOS -> CESTO / MONTE DE FRUTAS E LEGUMES 3D */}
        {categoria === 'Frescos' && (
          <View style={styles.obj3DStage}>
            <View style={styles.fruitsCluster3D}>
              {/* Frutas em camadas 3D */}
              <View style={[styles.fruitSphere3D, { backgroundColor: '#FACC15', width: 28, height: 28, left: 10, bottom: 14 }]}>
                <View style={styles.fruitShine} />
              </View>
              <View style={[styles.fruitSphere3D, { backgroundColor: '#EF4444', width: 26, height: 26, right: 10, bottom: 14 }]}>
                <View style={styles.fruitShine} />
              </View>
              <View style={[styles.fruitSphere3D, { backgroundColor: '#FB923C', width: 25, height: 25, left: 24, bottom: 24 }]}>
                <View style={styles.fruitShine} />
              </View>
              <View style={[styles.fruitSphere3D, { backgroundColor: '#22C55E', width: 24, height: 24, left: 18, bottom: 10 }]}>
                <View style={styles.fruitShine} />
              </View>
              {/* Taça / Cesto 3D na base */}
              <View style={styles.fruitBowl3D}>
                <View style={styles.fruitBowlRim} />
              </View>
            </View>
          </View>
        )}

        {/* 3. TALHO -> CUVETE / BANDEJA DE CARNE 3D */}
        {categoria === 'Talho' && (
          <View style={styles.obj3DStage}>
            <View style={styles.meatTray3D}>
              {/* Borda da cuvete */}
              <View style={styles.meatTrayOuter}>
                {/* Interior com carne */}
                <View style={styles.meatInner}>
                  <View style={styles.meatTextureLine} />
                  <View style={styles.meatTextureLine} />
                  {/* Etiqueta vermelha redonda igual à imagem */}
                  <View style={styles.meatSticker}>
                    <Ionicons name="restaurant" size={11} color="#FFFFFF" />
                  </View>
                </View>
                {/* Reflexo da película plástica */}
                <View style={styles.meatWrapGlare} />
              </View>
              {/* Base 3D da bandeja */}
              <View style={styles.meatTrayBottom3D} />
            </View>
          </View>
        )}

        {/* 4. MERCEARIA -> SACO DE ARROZ + FRASCO DE VIDRO 3D (como na imagem) */}
        {categoria === 'Mercearia' && (
          <View style={styles.obj3DStage}>
            <View style={styles.pantryDryRow3D}>
              {/* Frasco de vidro traseiro com tampa */}
              <View style={styles.glassJar3D}>
                <View style={styles.glassJarLid} />
                <View style={styles.glassJarGlass}>
                  <View style={styles.glassJarGrains} />
                  <View style={styles.glassJarGlare} />
                </View>
              </View>

              {/* Pacote de Arroz 3D à frente */}
              <View style={styles.ricePack3D}>
                <View style={styles.ricePackFront}>
                  <View style={styles.riceLabel}>
                    <Text style={styles.riceLabelTitle}>ARROZ</Text>
                    <View style={styles.riceGrainIcon} />
                  </View>
                </View>
                <View style={styles.ricePackSide} />
              </View>
            </View>
          </View>
        )}

        {/* 5. BEBIDAS -> GARRAFA 3D COM LÍQUIDO E RÓTULO */}
        {categoria === 'Bebidas' && (
          <View style={styles.obj3DStage}>
            <View style={styles.bottle3D}>
              <View style={styles.bottleCap3D} />
              <View style={styles.bottleNeck3D} />
              <View style={styles.bottleBody3D}>
                <View style={styles.bottleLiquid3D} />
                <View style={styles.bottleLabel3D}>
                  <Ionicons name="wine" size={14} color="#EC4899" />
                </View>
                <View style={styles.bottleHighlight3D} />
              </View>
            </View>
          </View>
        )}

        {/* 6. LIMPEZA -> PULVERIZADOR 3D */}
        {categoria === 'Limpeza' && (
          <View style={styles.obj3DStage}>
            <View style={styles.spray3D}>
              <View style={styles.sprayHead3D}>
                <View style={styles.sprayTip3D} />
              </View>
              <View style={styles.sprayNeck3D} />
              <View style={styles.sprayBody3D}>
                <View style={styles.sprayLiquid3D} />
                <Ionicons name="sparkles" size={16} color="#0284C7" />
                <View style={styles.bottleHighlight3D} />
              </View>
            </View>
          </View>
        )}

        {/* Placa de etiqueta na frente da prateleira */}
        <View style={styles.shelfNamePlate}>
          <Text style={styles.shelfNamePlateText} numberOfLines={1}>
            {categoria}
          </Text>
        </View>
      </TouchableOpacity>
    );
  };

  // --- ABA 1: DESPENSA 3D ---
  const renderDespensa = () => {
    const resultadosPesquisa = pesquisa.trim()
      ? produtos.filter((p) => p.nome.toLowerCase().includes(pesquisa.toLowerCase()))
      : [];

    return (
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.brandTag}>PANTRYMATH PRO • ARMÁRIO 3D</Text>
            <Text style={styles.pageTitle}>{nomeCasa}</Text>
          </View>
          <TouchableOpacity
            style={[styles.sortPill, { backgroundColor: tema.card, borderColor: tema.border }]}
            onPress={sincronizarTudo}
          >
            <Ionicons name="refresh" size={15} color="#4F46E5" />
          </TouchableOpacity>
        </View>

        {/* KPIs compactos */}
        <View style={styles.kpiRow}>
          <View style={[styles.kpiCard, { backgroundColor: tema.card, borderColor: tema.border }]}>
            <Text style={styles.kpiLabel}>PRODUTOS</Text>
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

        {/* Pesquisa rápida */}
        <View style={[styles.searchBox, { backgroundColor: tema.card, borderColor: tema.border }]}>
          <Ionicons name="search" size={18} color="#94A3B8" />
          <TextInput
            style={styles.searchInput}
            placeholder="Procurar produto na despensa..."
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

        {/* Resultados instantâneos se o utilizador estiver a pesquisar */}
        {pesquisa.trim().length > 0 && (
          <View style={[styles.searchResultsCard, { backgroundColor: tema.card, borderColor: tema.border }]}>
            <Text style={styles.searchResultsHeader}>
              Resultados ({resultadosPesquisa.length}) — toca para abrir categoria
            </Text>
            {resultadosPesquisa.length === 0 ? (
              <Text style={styles.metaText}>Nenhum produto encontrado com "{pesquisa}".</Text>
            ) : (
              resultadosPesquisa.map((item) => (
                <TouchableOpacity
                  key={item.id}
                  style={styles.searchResultRow}
                  onPress={() => {
                    setPesquisa('');
                    setCategoriaModal(item.categoria);
                  }}
                >
                  <Text style={{ fontWeight: '700', color: '#0F172A' }}>{item.nome}</Text>
                  <Text style={styles.metaText}>
                    {item.quantidade} {item.unidade} • {item.categoria}
                  </Text>
                </TouchableOpacity>
              ))
            )}
          </View>
        )}

        {carregandoDados ? (
          <ActivityIndicator size="large" color="#4F46E5" style={{ marginVertical: 40 }} />
        ) : (
          /* --- ARMÁRIO DE DESPENSA 3D EM MADEIRA --- */
          <View style={styles.cabinet3DOuter}>
            {/* Sanca / Topo de Madeira 3D */}
            <View style={styles.cabinetTopCrown}>
              <View style={styles.cabinetTopHighlight} />
            </View>

            {/* Interior do Armário com Paredes Laterais 3D */}
            <View style={styles.cabinetInterior}>
              <View style={styles.cabinetSideWallLeft} />
              <View style={styles.cabinetSideWallRight} />

              {/* PRATELEIRA 1 (SUPERIOR): LACTICÍNIOS, FRESCOS, TALHO */}
              <View style={styles.shelfBay3D}>
                <View style={styles.shelfBayBackShadow} />
                <View style={styles.shelfBayObjectsRow}>
                  {renderObjeto3DCategoria('Lacticínios')}
                  {renderObjeto3DCategoria('Frescos')}
                  {renderObjeto3DCategoria('Talho')}
                </View>
                {/* Plano horizontal 3D da madeira onde os objetos assentam */}
                <View style={styles.woodShelfDeck3D} />
                {/* Espessura frontal da tábua de madeira */}
                <View style={styles.woodShelfFrontEdge3D} />
              </View>

              {/* PRATELEIRA 2 (INFERIOR): MERCEARIA, BEBIDAS, LIMPEZA */}
              <View style={styles.shelfBay3D}>
                <View style={styles.shelfBayBackShadow} />
                <View style={styles.shelfBayObjectsRow}>
                  {renderObjeto3DCategoria('Mercearia')}
                  {renderObjeto3DCategoria('Bebidas')}
                  {renderObjeto3DCategoria('Limpeza')}
                </View>
                {/* Plano horizontal 3D da madeira */}
                <View style={styles.woodShelfDeck3D} />
                {/* Espessura frontal da tábua de madeira */}
                <View style={styles.woodShelfFrontEdge3D} />
              </View>
            </View>

            {/* Rodapé do Armário */}
            <View style={styles.cabinetBasePlinth} />
          </View>
        )}

        <Text style={styles.hintFooter}>
          Toca num produto da prateleira para abrir a categoria • Para adicionar novos itens, usa a aba Compras.
        </Text>
      </ScrollView>
    );
  };

  // --- ABA 2: COMPRAS (ÚNICO LOCAL ONDE SE ADICIONAM PRODUTOS) ---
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
          <Text style={styles.finishBtnText}>Finalizar e Guardar na Despensa</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.sectionTitle}>No Carrinho ({carrinho.length})</Text>
      {carrinho.length === 0 ? (
        <View style={[styles.emptyBox, { backgroundColor: tema.card, borderColor: tema.border }]}>
          <Ionicons name="cart-outline" size={32} color="#94A3B8" />
          <Text style={styles.emptyTitle}>Carrinho Vazio</Text>
          <Text style={styles.emptySub}>
            Usa o botão "Adicionar" acima para registar os produtos que compraste e enviá-los para a despensa.
          </Text>
        </View>
      ) : (
        carrinho.map((item) => (
          <View
            key={item.id}
            style={[styles.shoppingCard, { backgroundColor: tema.card, borderColor: tema.border }]}
          >
            <View style={{ flex: 1 }}>
              <View style={styles.metaRow}>
                <View style={[styles.catBadge, { backgroundColor: (CORES_CATEGORIA[item.categoria] || '#4F46E5') + '18' }]}>
                  <Text style={[styles.catBadgeText, { color: CORES_CATEGORIA[item.categoria] || '#4F46E5' }]}>
                    {item.categoria.toUpperCase()}
                  </Text>
                </View>
              </View>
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
            <Text style={styles.metaText}>Adiciona produtos nas Compras para ver a distribuição.</Text>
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

  // Produtos da categoria aberta no Pop-up de ecrã quase inteiro
  const itensDaCategoriaAberta = categoriaModal
    ? produtos
        .filter((p) => p.categoria === categoriaModal)
        .sort(
          (a, b) =>
            calcularDias(a.quantidade, a.consumoDiario, a.diasParaEsgotar) -
            calcularDias(b.quantidade, b.consumoDiario, b.diasParaEsgotar)
        )
    : [];

  const valorCategoriaAberta = itensDaCategoriaAberta.reduce(
    (acc, item) => acc + item.quantidade * item.preco,
    0
  );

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

      {/* --- BARRA DE NAVEGAÇÃO INFERIOR --- */}
      <View style={styles.tabBarOuter}>
        <View style={[styles.tabBar, { backgroundColor: tema.card }]}>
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

          <View style={styles.tabCenterZone}>
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => setAbaAtiva('despensa')}
              style={[
                styles.centerPantryCircle,
                abaAtiva === 'despensa' && styles.centerPantryCircleActive
              ]}
            >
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

      {/* --- POP-UP DE ECRÃ QUASE INTEIRO AO CLICAR NUM TIPO DE PRODUTO DA DESPENSA --- */}
      <Modal visible={Boolean(categoriaModal)} animationType="slide" transparent>
        <View style={styles.fullPopupOverlay}>
          {categoriaModal && (() => {
            const corCat = CORES_CATEGORIA[categoriaModal] || '#4F46E5';
            return (
              <View style={[styles.fullPopupSheet, { backgroundColor: tema.bg }]}>
                {/* Cabeçalho do Pop-up */}
                <View style={[styles.fullPopupHeader, { backgroundColor: tema.card, borderBottomColor: tema.border }]}>
                  <View style={{ flex: 1 }}>
                    <View style={[styles.catBadge, { backgroundColor: corCat + '18', alignSelf: 'flex-start', marginBottom: 4 }]}>
                      <Text style={[styles.catBadgeText, { color: corCat }]}>
                        PRATELEIRA DA DESPENSA
                      </Text>
                    </View>
                    <Text style={styles.fullPopupTitle}>{categoriaModal}</Text>
                    <Text style={styles.metaText}>
                      {itensDaCategoriaAberta.length}{' '}
                      {itensDaCategoriaAberta.length === 1 ? 'produto' : 'produtos'} • Valor em stock:{' '}
                      <Text style={{ fontWeight: '800', color: '#0F172A' }}>
                        {valorCategoriaAberta.toFixed(2)}€
                      </Text>
                    </Text>
                  </View>

                  <TouchableOpacity
                    style={styles.fullPopupCloseBtn}
                    onPress={() => setCategoriaModal(null)}
                  >
                    <Ionicons name="close" size={24} color="#0F172A" />
                  </TouchableOpacity>
                </View>

                {/* Lista de todos os produtos dessa categoria */}
                <ScrollView
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={{ padding: 20, paddingBottom: 40 }}
                >
                  {itensDaCategoriaAberta.length === 0 ? (
                    <View style={[styles.emptyBox, { backgroundColor: tema.card, borderColor: tema.border, marginTop: 20 }]}>
                      <Ionicons name="cube-outline" size={42} color="#94A3B8" />
                      <Text style={styles.emptyTitle}>Nenhum produto em {categoriaModal}</Text>
                      <Text style={styles.emptySub}>
                        Os produtos só entram na despensa através das compras. Vai à aba Compras para adicionar itens de {categoriaModal}.
                      </Text>
                      <TouchableOpacity
                        style={[styles.submitBtn, { paddingHorizontal: 24, marginTop: 18 }]}
                        onPress={() => {
                          setNovaCategoria(categoriaModal);
                          setCategoriaModal(null);
                          setAbaAtiva('compras');
                        }}
                      >
                        <Text style={styles.submitBtnText}>Ir para Compras</Text>
                      </TouchableOpacity>
                    </View>
                  ) : (
                    itensDaCategoriaAberta.map((item) => {
                      const dias = calcularDias(
                        item.quantidade,
                        item.consumoDiario,
                        item.diasParaEsgotar
                      );
                      const esgotado = item.quantidade <= 0;
                      const isCritico = dias <= diasAlerta;
                      const progresso = esgotado
                        ? 0
                        : dias === 999
                        ? 85
                        : Math.min(100, Math.round((dias / 14) * 100));

                      return (
                        <View
                          key={item.id}
                          style={[
                            styles.popupProductCard,
                            { backgroundColor: tema.card, borderColor: tema.border },
                            isCritico && styles.productCardAlert
                          ]}
                        >
                          <View style={styles.popupProductTop}>
                            <View style={{ flex: 1 }}>
                              <Text style={styles.popupProductName}>{item.nome}</Text>
                              <Text style={styles.metaText}>
                                Validade: {item.validade} • {item.preco.toFixed(2)}€/{item.unidade}
                              </Text>
                            </View>

                            <View style={styles.popupStockPill}>
                              <Text style={styles.popupStockNum}>{item.quantidade}</Text>
                              <Text style={styles.popupStockUnit}>{item.unidade}</Text>
                            </View>
                          </View>

                          {/* Barra de autonomia */}
                          <View style={[styles.runwayContainer, { borderTopColor: tema.accentBg }]}>
                            <View style={styles.runwayHeader}>
                              <Text
                                style={[
                                  styles.runwayText,
                                  isCritico && { color: '#DC2626', fontWeight: '700' }
                                ]}
                              >
                                {esgotado
                                  ? 'STOCK ESGOTADO'
                                  : dias === 999
                                  ? 'Consumo ainda não calculado'
                                  : `Autonomia estimada: ${dias} ${dias === 1 ? 'dia' : 'dias'}`}
                              </Text>
                              <Text style={styles.consumoRate}>
                                {item.consumoDiario} {item.unidade}/dia
                              </Text>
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

                          {/* Ações permitidas na despensa: CONSUMIR (-), PEDIR NAS COMPRAS, ELIMINAR */}
                          <View style={styles.popupActionsRow}>
                            <TouchableOpacity
                              disabled={esgotado}
                              style={[
                                styles.consumeBtn,
                                esgotado && { opacity: 0.4 }
                              ]}
                              onPress={() => consumirProdutoDespensa(item.id, 1)}
                            >
                              <Ionicons name="remove-circle-outline" size={16} color="#DC2626" />
                              <Text style={styles.consumeBtnText}>Consumir 1</Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                              disabled={esgotado}
                              style={[
                                styles.consumeBtn,
                                esgotado && { opacity: 0.4 }
                              ]}
                              onPress={() => consumirProdutoDespensa(item.id, 0.5)}
                            >
                              <Text style={styles.consumeBtnText}>− 0.5</Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                              style={styles.cartSendBtn}
                              onPress={() => {
                                adicionarSugestaoAoCarrinho(item);
                                notificar(
                                  'Adicionado às Compras',
                                  `${item.nome} (+${reposicaoAuto}) foi colocado no carrinho.`
                                );
                              }}
                            >
                              <Ionicons name="cart-outline" size={15} color="#4F46E5" />
                              <Text style={styles.cartSendBtnText}>Comprar</Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                              style={styles.trashMiniBtn}
                              onPress={() => removerProdutoDespensa(item.id, item.nome)}
                            >
                              <Ionicons name="trash-outline" size={16} color="#64748B" />
                            </TouchableOpacity>
                          </View>
                        </View>
                      );
                    })
                  )}
                </ScrollView>
              </View>
            );
          })()}
        </View>
      </Modal>

      {/* --- MODAL DE ADICIONAR AO CARRINHO (ABA COMPRAS) --- */}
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
                placeholder="Ex: Queijo Flamengo, Leite, Arroz..."
                placeholderTextColor="#94A3B8"
                value={novoNome}
                onChangeText={setNovoNome}
              />

              <Text style={styles.fieldLabel}>Categoria na Despensa</Text>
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
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 16 },
  brandTag: { fontSize: 11, fontWeight: '800', color: '#4F46E5', letterSpacing: 1.2, marginBottom: 2 },
  pageTitle: { fontSize: 25, fontWeight: '800', color: '#0F172A', letterSpacing: -0.5 },
  pageSubtitle: { fontSize: 13, color: '#64748B', marginBottom: 20, marginTop: 2 },
  sortPill: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 11, paddingVertical: 8, borderRadius: 12, borderWidth: 1 },
  kpiRow: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  kpiCard: { flex: 1, borderRadius: 16, padding: 12, borderWidth: 1, elevation: 1 },
  kpiCardAlert: { backgroundColor: '#FEF2F2', borderColor: '#FECACA' },
  kpiLabel: { fontSize: 10, fontWeight: '700', color: '#64748B', letterSpacing: 0.5 },
  kpiValue: { fontSize: 19, fontWeight: '800', color: '#0F172A', marginTop: 3 },
  searchBox: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10, borderWidth: 1, marginBottom: 16 },
  searchInput: { flex: 1, fontSize: 14, color: '#0F172A' },
  searchResultsCard: { borderRadius: 16, padding: 14, borderWidth: 1, marginBottom: 16 },
  searchResultsHeader: { fontSize: 11, fontWeight: '800', color: '#4F46E5', marginBottom: 8, textTransform: 'uppercase' },
  searchResultRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderTopWidth: 1, borderTopColor: '#F1F5F9' },

  // --- ARMÁRIO 3D EM MADEIRA ---
  cabinet3DOuter: {
    borderRadius: 22,
    overflow: 'hidden',
    elevation: 8,
    shadowColor: '#451A03',
    shadowOpacity: 0.22,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 8 }
  },
  cabinetTopCrown: {
    height: 18,
    backgroundColor: '#78350F',
    borderBottomWidth: 3,
    borderBottomColor: '#451A03',
    justifyContent: 'flex-start'
  },
  cabinetTopHighlight: {
    height: 4,
    backgroundColor: '#92400E'
  },
  cabinetInterior: {
    backgroundColor: '#EFE4D2',
    position: 'relative',
    paddingHorizontal: 10
  },
  cabinetSideWallLeft: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    width: 12,
    backgroundColor: '#92400E',
    borderRightWidth: 2,
    borderRightColor: '#5C2607',
    zIndex: 5
  },
  cabinetSideWallRight: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    right: 0,
    width: 12,
    backgroundColor: '#92400E',
    borderLeftWidth: 2,
    borderLeftColor: '#5C2607',
    zIndex: 5
  },
  shelfBay3D: {
    paddingTop: 22,
    position: 'relative'
  },
  shelfBayBackShadow: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 22,
    backgroundColor: 'rgba(69, 26, 3, 0.14)'
  },
  shelfBayObjectsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'flex-end',
    paddingHorizontal: 6,
    zIndex: 4,
    marginBottom: -10 // Os objetos pousam em cima da superfície horizontal 3D da madeira
  },
  woodShelfDeck3D: {
    height: 22,
    backgroundColor: '#E5C69B',
    borderTopWidth: 1,
    borderTopColor: '#D4AF7A',
    marginHorizontal: 2
  },
  woodShelfFrontEdge3D: {
    height: 16,
    backgroundColor: '#B47B44',
    borderTopWidth: 1.5,
    borderTopColor: '#F3D9B1',
    borderBottomWidth: 3,
    borderBottomColor: '#78350F',
    marginHorizontal: -10
  },
  cabinetBasePlinth: {
    height: 18,
    backgroundColor: '#5C2607'
  },

  // --- SLOTS E OBJETOS 3D NAS PRATELEIRAS ---
  pantrySlot3D: {
    width: '31%',
    alignItems: 'center',
    position: 'relative'
  },
  slotCountBadge: {
    position: 'absolute',
    top: -6,
    right: 6,
    zIndex: 20,
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 5,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    elevation: 4
  },
  slotCountBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '900'
  },
  objFloorShadow: {
    position: 'absolute',
    bottom: 22,
    width: 68,
    height: 12,
    borderRadius: 34,
    backgroundColor: 'rgba(69, 26, 3, 0.25)',
    zIndex: 1
  },
  obj3DStage: {
    height: 98,
    justifyContent: 'flex-end',
    alignItems: 'center',
    zIndex: 3,
    marginBottom: 4
  },
  shelfNamePlate: {
    backgroundColor: '#3E1C06',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#D97706',
    zIndex: 10,
    marginTop: 2
  },
  shelfNamePlateText: {
    color: '#FEF3C7',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.3
  },

  // 1. PACOTE DE LEITE 3D
  milkCap3D: {
    width: 14,
    height: 6,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
    alignSelf: 'flex-start',
    marginLeft: 12
  },
  milkGable3D: {
    flexDirection: 'row',
    height: 11
  },
  milkGableFront: {
    width: 42,
    height: 11,
    backgroundColor: '#22C55E',
    borderTopLeftRadius: 4,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderColor: '#15803D'
  },
  milkGableSide: {
    width: 14,
    height: 11,
    backgroundColor: '#15803D',
    borderTopRightRadius: 4
  },
  milkBox3D: {
    flexDirection: 'row',
    height: 68
  },
  milkFrontFace: {
    width: 42,
    height: 68,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#16A34A',
    borderBottomLeftRadius: 4,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6
  },
  milkBrandStripe: {
    backgroundColor: '#16A34A',
    width: '100%',
    paddingVertical: 2,
    alignItems: 'center'
  },
  milkBrandText: {
    color: '#FFFFFF',
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 0.5
  },
  milkSplash: {
    width: 24,
    height: 14,
    borderRadius: 10,
    backgroundColor: '#DCFCE7'
  },
  milkSideFace: {
    width: 14,
    height: 68,
    backgroundColor: '#16A34A',
    borderBottomRightRadius: 4,
    borderTopRightRadius: 1
  },

  // 2. FRUTAS 3D
  fruitsCluster3D: {
    width: 78,
    height: 76,
    position: 'relative',
    justifyContent: 'flex-end',
    alignItems: 'center'
  },
  fruitSphere3D: {
    position: 'absolute',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: 'rgba(0,0,0,0.12)',
    elevation: 3
  },
  fruitShine: {
    width: 7,
    height: 4,
    borderRadius: 4,
    backgroundColor: 'rgba(255,255,255,0.65)',
    marginTop: 4,
    marginLeft: 5
  },
  fruitBowl3D: {
    width: 68,
    height: 22,
    backgroundColor: '#D97706',
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
    borderWidth: 1.5,
    borderColor: '#92400E',
    overflow: 'hidden'
  },
  fruitBowlRim: {
    height: 5,
    backgroundColor: '#F59E0B'
  },

  // 3. CUVETE DE TALHO 3D
  meatTray3D: {
    alignItems: 'center'
  },
  meatTrayOuter: {
    width: 74,
    height: 44,
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#CBD5E1',
    padding: 4,
    position: 'relative',
    overflow: 'hidden'
  },
  meatInner: {
    flex: 1,
    backgroundColor: '#F87171',
    borderRadius: 6,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 4
  },
  meatTextureLine: {
    width: '80%',
    height: 3,
    backgroundColor: '#FECACA',
    borderRadius: 2
  },
  meatSticker: {
    position: 'absolute',
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#DC2626',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center'
  },
  meatWrapGlare: {
    position: 'absolute',
    top: 3,
    left: 8,
    right: 22,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.75)'
  },
  meatTrayBottom3D: {
    width: 64,
    height: 6,
    backgroundColor: '#94A3B8',
    borderBottomLeftRadius: 6,
    borderBottomRightRadius: 6
  },

  // 4. MERCEARIA (FRASCO DE VIDRO + SACO DE ARROZ 3D)
  pantryDryRow3D: {
    flexDirection: 'row',
    alignItems: 'flex-end'
  },
  glassJar3D: {
    alignItems: 'center',
    marginRight: -10,
    marginBottom: 4
  },
  glassJarLid: {
    width: 26,
    height: 7,
    backgroundColor: '#92400E',
    borderRadius: 3
  },
  glassJarGlass: {
    width: 30,
    height: 54,
    backgroundColor: 'rgba(255,255,255,0.75)',
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    justifyContent: 'flex-end',
    overflow: 'hidden'
  },
  glassJarGrains: {
    height: '72%',
    backgroundColor: '#D97706'
  },
  glassJarGlare: {
    position: 'absolute',
    top: 6,
    left: 4,
    width: 3,
    height: 36,
    backgroundColor: 'rgba(255,255,255,0.8)',
    borderRadius: 2
  },
  ricePack3D: {
    flexDirection: 'row',
    height: 60
  },
  ricePackFront: {
    width: 40,
    height: 60,
    backgroundColor: '#FEFCE8',
    borderWidth: 1.5,
    borderColor: '#CA8A04',
    borderTopLeftRadius: 6,
    borderBottomLeftRadius: 5,
    justifyContent: 'center',
    alignItems: 'center'
  },
  riceLabel: {
    backgroundColor: '#15803D',
    paddingHorizontal: 5,
    paddingVertical: 4,
    borderRadius: 4,
    alignItems: 'center'
  },
  riceLabelTitle: {
    color: '#FFFFFF',
    fontSize: 7.5,
    fontWeight: '900'
  },
  riceGrainIcon: {
    width: 10,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#FDE047',
    marginTop: 2
  },
  ricePackSide: {
    width: 11,
    height: 60,
    backgroundColor: '#EAB308',
    borderTopRightRadius: 5,
    borderBottomRightRadius: 5
  },

  // 5. GARRAFA DE BEBIDAS 3D
  bottle3D: {
    alignItems: 'center'
  },
  bottleCap3D: {
    width: 14,
    height: 7,
    backgroundColor: '#DB2777',
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3
  },
  bottleNeck3D: {
    width: 12,
    height: 12,
    backgroundColor: 'rgba(255,255,255,0.85)',
    borderLeftWidth: 1.5,
    borderRightWidth: 1.5,
    borderColor: '#F472B6'
  },
  bottleBody3D: {
    width: 38,
    height: 60,
    backgroundColor: '#FDF2F8',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#EC4899',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden'
  },
  bottleLiquid3D: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: '75%',
    backgroundColor: '#FBCFE8'
  },
  bottleLabel3D: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#F9A8D4'
  },
  bottleHighlight3D: {
    position: 'absolute',
    top: 8,
    left: 5,
    width: 4,
    height: 40,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.75)'
  },

  // 6. PULVERIZADOR DE LIMPEZA 3D
  spray3D: {
    alignItems: 'center'
  },
  sprayHead3D: {
    width: 28,
    height: 10,
    backgroundColor: '#0284C7',
    borderRadius: 4,
    marginLeft: 8,
    justifyContent: 'center'
  },
  sprayTip3D: {
    width: 6,
    height: 6,
    backgroundColor: '#38BDF8',
    borderRadius: 2,
    alignSelf: 'flex-end'
  },
  sprayNeck3D: {
    width: 14,
    height: 10,
    backgroundColor: '#7DD3FC'
  },
  sprayBody3D: {
    width: 42,
    height: 58,
    backgroundColor: '#E0F2FE',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    borderBottomLeftRadius: 8,
    borderBottomRightRadius: 8,
    borderWidth: 1.5,
    borderColor: '#0284C7',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden'
  },
  sprayLiquid3D: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: '70%',
    backgroundColor: '#BAE6FD'
  },

  hintFooter: { textAlign: 'center', fontSize: 11, color: '#64748B', marginTop: 16, fontWeight: '600' },

  // --- POP-UP DE ECRÃ QUASE INTEIRO DA CATEGORIA ---
  fullPopupOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'flex-end'
  },
  fullPopupSheet: {
    height: '92%',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    overflow: 'hidden'
  },
  fullPopupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 22,
    borderBottomWidth: 1
  },
  fullPopupTitle: {
    fontSize: 26,
    fontWeight: '900',
    color: '#0F172A',
    letterSpacing: -0.5
  },
  fullPopupCloseBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center'
  },
  popupProductCard: {
    borderRadius: 18,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    elevation: 1
  },
  popupProductTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  popupProductName: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 3
  },
  popupStockPill: {
    backgroundColor: '#0F172A',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    alignItems: 'center'
  },
  popupStockNum: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '900'
  },
  popupStockUnit: {
    color: '#CBD5E1',
    fontSize: 10,
    fontWeight: '700'
  },
  popupActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 14
  },
  consumeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10
  },
  consumeBtnText: {
    color: '#DC2626',
    fontSize: 12,
    fontWeight: '800'
  },
  cartSendBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#EEF2FF',
    borderColor: '#C7D2FE',
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    marginLeft: 'auto'
  },
  cartSendBtnText: {
    color: '#4F46E5',
    fontSize: 12,
    fontWeight: '800'
  },
  trashMiniBtn: {
    padding: 8,
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0'
  },

  // --- OUTROS COMPONENTES ---
  productCardAlert: { borderColor: '#FCA5A5', backgroundColor: '#FFFBFB' },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4, flexWrap: 'wrap' },
  catBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  catBadgeText: { fontSize: 10, fontWeight: '800', letterSpacing: 0.4 },
  metaText: { fontSize: 12, color: '#64748B', fontWeight: '500' },
  productName: { fontSize: 16, fontWeight: '700', color: '#0F172A' },
  runwayContainer: { marginTop: 12, paddingTop: 10, borderTopWidth: 1 },
  runwayHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  runwayText: { fontSize: 12, color: '#475569', fontWeight: '600' },
  consumoRate: { fontSize: 11, color: '#94A3B8', fontWeight: '600' },
  progressTrack: { height: 7, borderRadius: 4, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 4 },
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

  // --- BARRA DE NAVEGAÇÃO ---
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
  tabLeftZone: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  tabCenterZone: { width: 82, alignItems: 'center', justifyContent: 'center', overflow: 'visible' },
  tabRightZone: { flex: 1.5, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around' },
  sideTabBtn: { alignItems: 'center', justifyContent: 'center', paddingVertical: 6, paddingHorizontal: 10, borderRadius: 12, gap: 2 },
  sideTabBtnActive: { backgroundColor: '#EEF2FF' },
  sideTabLabel: { fontSize: 10, fontWeight: '700', color: '#64748B' },
  sideTabLabelActive: { color: '#4F46E5', fontWeight: '800' },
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
  centerPantryCircleActive: { backgroundColor: '#4338CA', transform: [{ scale: 1.04 }] },
  pantryDoorsIcon: { width: 30, height: 24, flexDirection: 'row', borderWidth: 2.4, borderColor: '#FFFFFF', borderRadius: 3 },
  pantryDoorLeft: { flex: 1, borderRightWidth: 1.2, borderRightColor: '#FFFFFF', justifyContent: 'center', alignItems: 'flex-end', paddingRight: 2 },
  pantryDoorRight: { flex: 1, borderLeftWidth: 1.2, borderLeftColor: '#FFFFFF', justifyContent: 'center', alignItems: 'flex-start', paddingLeft: 2 },
  pantryDoorHandle: { width: 2, height: 5, backgroundColor: '#FFFFFF', borderRadius: 1 },
  tabBadge: { position: 'absolute', top: -4, right: -8, backgroundColor: '#EF4444', minWidth: 15, height: 15, borderRadius: 8, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 3 },
  tabBadgeText: { color: '#FFFFFF', fontSize: 9, fontWeight: '800' },

  // --- MODAL DE COMPRAS ---
  modalOverlay: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.55)', justifyContent: 'flex-end' },
  modalSheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, maxHeight: '88%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  modalTitle: { fontSize: 20, fontWeight: '800', color: '#0F172A' },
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