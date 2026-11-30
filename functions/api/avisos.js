// Avisos meteorológicos do Inmet em vigor ou previstos, filtrados por região.
// ?local=vale (padrão): Vale do Paraíba Paulista com o Litoral Norte (39 municípios da mesorregião IBGE 3513).
// ?local=SP, MG, RJ...: um estado.  ?local=BR: o país inteiro.
// Lê a API pública do Inmet (conteúdo de domínio público, citar a fonte) e devolve só o que o site mostra.
// Não guarda nada de quem visita.
const FONTE = "https://apiprevmet3.inmet.gov.br/avisos/ativos";
const VALE = new Set([
  3502507, 3503158, 3503505, 3504909, 3508504, 3508603, 3509700, 3509957, 3510500, 3513405, 3513603, 3518404, 3520202,
  3520400, 3524402, 3524907, 3526308, 3526605, 3527207, 3531704, 3532306, 3535606, 3538006, 3538501, 3540754, 3541901,
  3542305, 3544301, 3546009, 3548203, 3548609, 3549607, 3549904, 3550001, 3550704, 3552007, 3554102, 3554805, 3555406,
].map(String));
const UFS = {
  AC: "Acre", AL: "Alagoas", AP: "Amapá", AM: "Amazonas", BA: "Bahia", CE: "Ceará", DF: "Distrito Federal",
  ES: "Espírito Santo", GO: "Goiás", MA: "Maranhão", MT: "Mato Grosso", MS: "Mato Grosso do Sul", MG: "Minas Gerais",
  PA: "Pará", PB: "Paraíba", PR: "Paraná", PE: "Pernambuco", PI: "Piauí", RJ: "Rio de Janeiro", RN: "Rio Grande do Norte",
  RS: "Rio Grande do Sul", RO: "Rondônia", RR: "Roraima", SC: "Santa Catarina", SP: "São Paulo", SE: "Sergipe", TO: "Tocantins",
};
// Número de municípios de cada estado (IBGE), para dizer "446 de 497 cidades".
const MUN_UF = {
  AC: 22, AL: 102, AP: 16, AM: 62, BA: 417, CE: 184, DF: 1, ES: 78, GO: 246, MA: 217, MT: 142, MS: 79, MG: 853, PA: 144,
  PB: 223, PR: 399, PE: 185, PI: 224, RJ: 92, RN: 167, RS: 497, RO: 52, RR: 15, SC: 295, SP: 645, SE: 75, TO: 139,
};
const NIVEL = { "Perigo Potencial": "amarelo", "Perigo": "laranja", "Grande Perigo": "vermelho" };
const PESO = { vermelho: 3, laranja: 2, amarelo: 1 };
const MUN = /([^,]+?) - ([A-Z]{2}) \((\d{7})\)/g;
const MAX_NOMES = 8;

function json(corpo, status = 200, maxAge = 300) {
  return new Response(JSON.stringify(corpo), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": `public, max-age=${maxAge}`,
      "access-control-allow-origin": "*",
    },
  });
}

// Hora de Brasília no formato que o Inmet usa ("AAAA-MM-DD HH:MM"), para comparar como texto.
function agoraBrasilia() {
  return new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 16).replace("T", " ");
}

function municipios(a) {
  const lista = [];
  for (const m of String(a.municipios || "").matchAll(MUN)) lista.push({ nome: m[1].trim(), uf: m[2], cod: m[3] });
  return lista;
}

export async function onRequestGet({ request }) {
  const pedido = (new URL(request.url).searchParams.get("local") || "vale").trim();
  const local = pedido.toLowerCase() === "vale" ? "vale" : pedido.toUpperCase();
  if (local !== "vale" && local !== "BR" && !UFS[local]) return json({ ok: false, erro: "Local inválido. Use vale, BR ou a sigla de um estado." }, 400, 3600);

  let dados;
  try {
    const r = await fetch(FONTE, {
      headers: { "user-agent": "Mozilla/5.0 (monitor de prontidao civil)", accept: "application/json" },
      cf: { cacheTtl: 300, cacheEverything: true },
    });
    if (!r.ok) throw new Error("Inmet respondeu " + r.status);
    dados = await r.json();
  } catch (e) {
    return json({ ok: false, erro: "Não foi possível consultar o Inmet agora." }, 502, 60);
  }

  const agora = agoraBrasilia();
  const avisos = [];
  const porUf = {};          // estado -> avisos válidos que o atingem (para o seletor mostrar quantos)
  let valeAvisos = 0, brAvisos = 0;
  for (const a of [...(dados.hoje || []), ...(dados.futuro || [])]) {
    if (a.encerrado || !a.inicio || !a.fim || a.fim < agora) continue;
    const todos = municipios(a);
    if (todos.length) brAvisos++;
    const ufsDoAviso = new Set(todos.map(m => m.uf));
    ufsDoAviso.forEach(u => { porUf[u] = (porUf[u] || 0) + 1; });
    if (todos.some(m => VALE.has(m.cod))) valeAvisos++;

    const dentro = local === "vale" ? todos.filter(m => VALE.has(m.cod)) : local === "BR" ? todos : todos.filter(m => m.uf === local);
    if (!dentro.length) continue;
    const nivel = NIVEL[a.severidade] || "amarelo";
    const ufs = [...new Set(dentro.map(m => m.uf))].sort();
    avisos.push({
      id: a.id_aviso,
      tipo: String(a.descricao || "Aviso"),
      severidade: String(a.severidade || ""),
      nivel,
      inicio: a.inicio,
      fim: a.fim,
      em_vigor: a.inicio <= agora,
      total_cidades: dentro.length,
      // No Vale vão todos os nomes (são no máximo 39); no estado ou no país, só uma amostra.
      cidades: dentro.map(m => m.nome).sort((x, y) => x.localeCompare(y, "pt-BR")).slice(0, local === "vale" ? 39 : MAX_NOMES),
      ufs,
      riscos: (a.riscos || []).map(String).slice(0, 2),
    });
  }
  // Primeiro o que está valendo; depois o mais grave; depois pelo início.
  avisos.sort((x, y) => (y.em_vigor - x.em_vigor) || (PESO[y.nivel] - PESO[x.nivel]) || x.inicio.localeCompare(y.inicio));

  return json({
    ok: true,
    consultado: agora,
    local,
    nome: local === "vale" ? "Vale do Paraíba e Litoral Norte (SP)" : local === "BR" ? "Brasil" : UFS[local],
    total_municipios: local === "vale" ? VALE.size : local === "BR" ? null : MUN_UF[local],
    fonte: "Inmet",
    link: "https://avisos.inmet.gov.br",
    contagem: { vale: valeAvisos, BR: brAvisos, ...porUf },
    avisos,
  });
}
