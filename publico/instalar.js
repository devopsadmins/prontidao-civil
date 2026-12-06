/* Instalar o app (PWA): aviso único no celular + botão "Instalar app" que continua disponível depois.
   Fonte única: ~/Documents/familia/instalar.js. Para atualizar os sites, rode ~/Documents/familia/sync.sh e publique cada um.
   Uso: <script src="/instalar.js" defer data-nome="Monitor de Boatos" data-icone="/icons/icon-192.png" data-sw="/sw.js"></script>
     data-sw     (opcional) registra o service worker indicado.
     data-cor    (opcional) cor do botão; o padrão é a theme-color da página.
     data-botao  (opcional) onde fica o botão permanente:
                   ausente  -> pílula flutuante no canto inferior direito;
                   "#id"    -> usa um botão da própria página (fica visível só quando dá para instalar);
                   "0"      -> sem botão (a página já tem o seu).
   Android e computador (Chrome, Edge, Samsung): usa o pedido de instalação do próprio navegador.
   iPhone e iPad (Safari): o Safari não tem esse pedido; o aviso e o botão ensinam "Adicionar à Tela de Início".
   O aviso automático aparece uma vez por navegador (marca em localStorage e cookie de 1 ano). O botão continua.
   Nada é enviado para fora. Páginas podem chamar window.instalarApp() nos próprios botões. */
(function () {
  const script = document.currentScript;
  const cfg = script ? script.dataset : {};
  const nome = cfg.nome || document.title;
  const icone = cfg.icone || "";
  const cor = cfg.cor || (document.querySelector('meta[name="theme-color"]') || {}).content || "#1f2937";

  if (cfg.sw && "serviceWorker" in navigator && location.protocol === "https:") {
    window.addEventListener("load", () => navigator.serviceWorker.register(cfg.sw).catch(() => {}));
  }

  const instalado = ["standalone", "fullscreen", "minimal-ui"].some(m => matchMedia("(display-mode: " + m + ")").matches)
    || navigator.standalone === true;
  if (instalado) return;

  const CHAVE = "pwa-aviso-" + location.host.replace(/[^a-z0-9]/gi, "-");
  const celular = matchMedia("(pointer: coarse)").matches && Math.min(screen.width, screen.height) < 820;
  let jaViu = false;
  try { jaViu = localStorage.getItem(CHAVE) === "1"; } catch (e) { /* modo privado */ }
  jaViu = jaViu || document.cookie.split("; ").includes(CHAVE + "=1");
  function marcar() {
    jaViu = true;
    try { localStorage.setItem(CHAVE, "1"); } catch (e) { /* modo privado */ }
    document.cookie = CHAVE + "=1; max-age=31536000; path=/; SameSite=Lax" + (location.protocol === "https:" ? "; Secure" : "");
  }

  const ua = navigator.userAgent;
  const ios = /iP(hone|ad|od)/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const safari = ios && !/CriOS|FxiOS|EdgiOS|OPiOS|GSA\//.test(ua);
  let pedido = null;

  // cor muito escura (ex.: tema azul-marinho ou preto) some no cartão escuro: no modo escuro o botão vira claro
  const escura = (() => { const m = /^#?([0-9a-f]{6})$/i.exec(cor.trim()); if (!m) return false;
    const n = parseInt(m[1], 16), c = [n >> 16, (n >> 8) & 255, n & 255].map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
    return .2126 * c[0] + .7152 * c[1] + .0722 * c[2] < .06; })();

  let estilo = false;
  function css() {
    if (estilo) return; estilo = true;
    const st = document.createElement("style");
    st.textContent = `
      #pwa-aviso{position:fixed;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom,0px));z-index:2147483000;
        background:#fff;color:#14181f;border-radius:16px;box-shadow:0 12px 40px rgba(0,0,0,.28),0 0 0 1px rgba(0,0,0,.06);
        padding:16px;font:15px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;max-width:480px;margin:0 auto;
        animation:pwa-sobe .35s ease both}
      @keyframes pwa-sobe{from{transform:translateY(24px);opacity:0}to{transform:none;opacity:1}}
      #pwa-aviso .pwa-topo{display:flex;gap:12px;align-items:center}
      #pwa-aviso img{width:48px;height:48px;border-radius:12px;flex:none}
      #pwa-aviso strong{display:block;font-size:16px}
      #pwa-aviso p{margin:2px 0 0;color:#4b5563;font-size:14px}
      #pwa-aviso .pwa-acoes{display:flex;gap:8px;justify-content:flex-end;margin-top:14px}
      #pwa-aviso button{font:inherit;font-weight:600;border:0;border-radius:999px;padding:10px 18px;cursor:pointer;min-height:44px}
      #pwa-aviso .pwa-nao{background:transparent;color:#4b5563}
      #pwa-aviso .pwa-sim{background:${cor};color:#fff}
      #pwa-aviso .pwa-ios{margin-top:10px;font-size:14px;color:#14181f;background:#f3f4f6;border-radius:10px;padding:10px 12px}
      #pwa-aviso .pwa-ios svg{width:16px;height:16px;vertical-align:-3px}
      #pwa-botao{position:fixed;right:14px;bottom:calc(14px + env(safe-area-inset-bottom,0px));z-index:2147482999;
        display:inline-flex;align-items:center;gap:8px;min-height:44px;padding:0 16px 0 12px;border-radius:999px;border:0;cursor:pointer;
        font:600 14px/1 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;background:${cor};color:#fff;
        box-shadow:0 6px 20px rgba(0,0,0,.25),0 0 0 1px rgba(255,255,255,.12);animation:pwa-sobe .35s ease both}
      #pwa-botao svg{width:18px;height:18px}
      #pwa-botao:focus-visible{outline:3px solid #fff;outline-offset:2px}
      @media print{#pwa-botao,#pwa-aviso{display:none}}
      @media (prefers-reduced-motion:reduce){#pwa-aviso,#pwa-botao{animation:none}}
      @media (prefers-color-scheme:dark){#pwa-aviso{background:#1b1f27;color:#f3f4f6}#pwa-aviso p,#pwa-aviso .pwa-nao{color:#aeb6c4}
        #pwa-aviso .pwa-ios{background:#262b35;color:#f3f4f6}#pwa-aviso .pwa-sim.pwa-clara,#pwa-botao.pwa-clara{background:#f3f4f6;color:#14181f}}`;
    document.head.appendChild(st);
  }

  const SETA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12M7 10l5 5 5-5M5 21h14"/></svg>';
  const COMPARTILHAR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12M7 8l5-5 5 5M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>';

  // ---------- botão permanente ----------
  let botao = null;
  function prepararBotao() {
    if (cfg.botao === "0" || botao) return;
    if (cfg.botao && cfg.botao.startsWith("#")) {
      botao = document.querySelector(cfg.botao);
      if (!botao) return;
      botao.addEventListener("click", instalar);
    } else {
      css();
      botao = document.createElement("button");
      botao.type = "button";
      botao.id = "pwa-botao";
      if (escura) botao.classList.add("pwa-clara");
      botao.innerHTML = SETA + "<span>Instalar app</span>";
      botao.setAttribute("aria-label", "Instalar o " + nome + " como aplicativo");
      botao.hidden = true;
      botao.addEventListener("click", instalar);
      document.body.appendChild(botao);
    }
    atualizarBotao();
  }
  function atualizarBotao() {
    if (!botao) return;
    const pode = !!pedido || safari;
    botao.hidden = !pode || !!document.getElementById("pwa-aviso");
  }

  function instalar() {
    if (pedido) {
      const p = pedido; pedido = null; atualizarBotao();
      try { Promise.resolve(p.prompt()).catch(() => {}); } catch (e) { /* já usado */ }
    } else if (safari) {
      mostrar("ios", false);
    }
  }
  window.instalarApp = instalar;

  // ---------- aviso ----------
  function mostrar(modo, automatico) {
    if (document.getElementById("pwa-aviso")) return;
    if (automatico) marcar();
    css();
    const caixa = document.createElement("div");
    caixa.id = "pwa-aviso";
    caixa.setAttribute("role", "dialog");
    caixa.setAttribute("aria-labelledby", "pwa-aviso-titulo");
    caixa.innerHTML =
      '<div class="pwa-topo">' + (icone ? '<img alt="" src="' + icone + '">' : "") +
      '<div><strong id="pwa-aviso-titulo"></strong><p>Abre direto da tela inicial, como um aplicativo, sem passar pela loja.</p></div></div>' +
      (modo === "ios"
        ? '<div class="pwa-ios">Toque em ' + COMPARTILHAR + ' <b>Compartilhar</b> na barra do Safari e depois em <b>Adicionar à Tela de Início</b>.</div>' +
          '<div class="pwa-acoes"><button type="button" class="pwa-nao">Entendi</button></div>'
        : '<div class="pwa-acoes"><button type="button" class="pwa-nao">Agora não</button><button type="button" class="pwa-sim' + (escura ? " pwa-clara" : "") + '">Instalar</button></div>');
    caixa.querySelector("strong").textContent = "Instale o " + nome;
    document.body.appendChild(caixa);
    atualizarBotao();

    const fechar = () => { caixa.remove(); document.removeEventListener("keydown", tecla); atualizarBotao(); };
    const tecla = ev => { if (ev.key === "Escape") fechar(); };
    document.addEventListener("keydown", tecla);
    caixa.querySelector(".pwa-nao").addEventListener("click", fechar);
    const sim = caixa.querySelector(".pwa-sim");
    if (sim) sim.addEventListener("click", () => { fechar(); instalar(); });
    caixa.querySelector(".pwa-nao").focus({ preventScroll: true });
  }

  function iniciar() {
    prepararBotao();
    // iPhone/iPad no Safari: aviso com a instrução alguns segundos depois de abrir, uma vez só.
    if (safari && celular && !jaViu) setTimeout(() => mostrar("ios", true), 4000);
  }
  if (document.body) iniciar(); else document.addEventListener("DOMContentLoaded", iniciar);

  // Android e computador: o navegador avisa quando o site pode ser instalado.
  window.addEventListener("beforeinstallprompt", ev => {
    ev.preventDefault();
    pedido = ev;
    atualizarBotao();
    if (celular && !jaViu) setTimeout(() => mostrar("android", true), 2500);
  });
  window.addEventListener("appinstalled", () => {
    marcar(); pedido = null;
    const c = document.getElementById("pwa-aviso"); if (c) c.remove();
    if (botao) botao.hidden = true;
  });
})();
