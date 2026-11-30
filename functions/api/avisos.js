// Avisos meteorológicos do Inmet em vigor ou previstos para o Vale do Paraíba Paulista (com o Litoral Norte).
// Lê a API pública do Inmet (conteúdo de domínio público, citar a fonte), filtra pelos códigos IBGE
// dos 39 municípios da mesorregião 3513 e devolve só o que o site mostra. Não guarda nada de quem visita.
const FONTE = "https://apiprevmet3.inmet.gov.br/avisos/ativos";
const VALE = {
  3502507: "Aparecida", 3503158: "Arapeí", 3503505: "Areias", 3504909: "Bananal", 3508504: "Caçapava",
  3508603: "Cachoeira Paulista", 3509700: "Campos do Jordão", 3509957: "Canas", 3510500: "Caraguatatuba",
  3513405: "Cruzeiro", 3513603: "Cunha", 3518404: "Guaratinguetá", 3520202: "Igaratá", 3520400: "Ilhabela",
  3524402: "Jacareí", 3524907: "Jambeiro", 3526308: "Lagoinha", 3526605: "Lavrinhas", 3527207: "Lorena",
  3531704: "Monteiro Lobato", 3532306: "Natividade da Serra", 3535606: "Paraibuna", 3538006: "Pindamonhangaba",
  3538501: "Piquete", 3540754: "Potim", 3541901: "Queluz", 3542305: "Redenção da Serra", 3544301: "Roseira",
  3546009: "Santa Branca", 3548203: "Santo Antônio do Pinhal", 3548609: "São Bento do Sapucaí",
  3549607: "São José do Barreiro", 3549904: "São José dos Campos", 3550001: "São Luiz do Paraitinga",
  3550704: "São Sebastião", 3552007: "Silveiras", 3554102: "Taubaté", 3554805: "Tremembé", 3555406: "Ubatuba",
};
const TOTAL = Object.keys(VALE).length;
const NIVEL = { "Perigo Potencial": "amarelo", "Perigo": "laranja", "Grande Perigo": "vermelho" };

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

export async function onRequestGet() {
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
  for (const a of [...(dados.hoje || []), ...(dados.futuro || [])]) {
    if (a.encerrado || !a.inicio || !a.fim || a.fim < agora) continue;
    const cidades = String(a.geocodes || "").split(",").map(g => VALE[g.trim()]).filter(Boolean);
    if (!cidades.length) continue;
    const cor = /^#[0-9a-f]{6}$/i.test(a.aviso_cor || "") ? a.aviso_cor : null;
    avisos.push({
      id: a.id_aviso,
      tipo: String(a.descricao || "Aviso"),
      severidade: String(a.severidade || ""),
      nivel: NIVEL[a.severidade] || "amarelo",
      cor,
      inicio: a.inicio,
      fim: a.fim,
      em_vigor: a.inicio <= agora,
      cidades: cidades.sort((x, y) => x.localeCompare(y, "pt-BR")),
      riscos: (a.riscos || []).map(String).slice(0, 2),
      instrucoes: (a.instrucoes || []).map(s => String(s).trim()).filter(Boolean).slice(0, 3),
    });
  }
  // Primeiro o que está valendo, depois pelo início; entre iguais, o mais grave antes.
  const peso = { vermelho: 3, laranja: 2, amarelo: 1 };
  avisos.sort((x, y) => (y.em_vigor - x.em_vigor) || x.inicio.localeCompare(y.inicio) || (peso[y.nivel] - peso[x.nivel]));

  return json({
    ok: true,
    consultado: agora,
    regiao: "Vale do Paraíba e Litoral Norte (SP)",
    total_municipios: TOTAL,
    fonte: "Inmet",
    link: "https://avisos.inmet.gov.br",
    avisos,
  });
}
