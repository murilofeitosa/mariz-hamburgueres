/* ============================================================
   Mariz Hambúrgueres — lógica do site (JavaScript puro, sem dependências)
   ============================================================ */
(function () {
  "use strict";

  var CFG = window.MARIZ_CONFIG;
  var MENU = window.MARIZ_MENU;
  var Art = window.BurgerArt;

  var CART_KEY = "mariz_cart_v1";
  var CLIENT_KEY = "mariz_cliente_v1";

  var CATS = [
    { key: "tradicionais", nome: "Tradicionais", sub: "Clássicos da casa", icon: "i-flame" },
    { key: "premium", nome: "Premium", sub: "Cortes nobres", icon: "i-crown" },
    { key: "adicionais", nome: "Adicionais", sub: "Turbine qualquer lanche", icon: "i-plus" }
  ];

  var state = { pao: 0, cart: [], modal: null, query: "" };

  /* ---------- Utilidades ---------- */
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var brl = function (n) { return "R$ " + n.toFixed(2).replace(".", ","); };
  var esc = function (s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  };
  var norm = function (s) { return String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase(); };
  var icon = function (id, cls) { return '<svg class="ic' + (cls ? " " + cls : "") + '" aria-hidden="true"><use href="#' + id + '"/></svg>'; };

  function store(key, val) {
    try {
      if (val === undefined) return JSON.parse(localStorage.getItem(key));
      localStorage.setItem(key, JSON.stringify(val));
    } catch (e) { return null; }
  }

  var ALL = MENU.tradicionais.concat(MENU.premium);
  function findItem(id) { return ALL.filter(function (i) { return i.id === id; })[0]; }
  function findExtra(id) { return MENU.adicionais.filter(function (a) { return a.id === id; })[0]; }
  function catOf(item) { return MENU.premium.indexOf(item) > -1 ? "Premium" : "Tradicional"; }

  function whatsUrl(text) {
    var base = "https://wa.me/" + CFG.whatsapp;
    return text ? base + "?text=" + encodeURIComponent(text) : base;
  }

  var toastT;
  function toast(msg) {
    var t = $("#toast");
    // diálogos abertos ficam por cima de tudo: o aviso precisa ir para dentro deles
    var host = $("dialog[open]") || document.body;
    if (t.parentNode !== host) host.appendChild(t);
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toastT);
    toastT = setTimeout(function () { t.classList.remove("show"); }, 2400);
  }

  // Realça o termo buscado (ignorando acentos) sem quebrar o HTML
  function highlight(text, q) {
    if (!q) return esc(text);
    var n = norm(text), i = n.indexOf(q);
    if (i < 0) return esc(text);
    return esc(text.slice(0, i)) + "<mark>" + esc(text.slice(i, i + q.length)) + "</mark>" + esc(text.slice(i + q.length));
  }

  /* ---------- Horários ---------- */
  function toMin(hhmm) { var p = hhmm.split(":"); return Number(p[0]) * 60 + Number(p[1]); }

  function openState(now) {
    now = now || new Date();
    var d = now.getDay();
    var m = now.getHours() * 60 + now.getMinutes();
    var H = CFG.horarios;
    var h = H[d], prev = H[(d + 6) % 7];

    // expediente de ontem que passou da meia-noite
    if (prev && !prev.fechado && toMin(prev.fecha) <= toMin(prev.abre) && m < toMin(prev.fecha)) {
      return { open: true, until: prev.fecha };
    }
    if (h && !h.fechado) {
      var a = toMin(h.abre), f = toMin(h.fecha);
      var overnight = f <= a;
      if (m >= a && (overnight || m < f)) return { open: true, until: h.fecha };
      if (m < a) return { open: false, next: "hoje às " + h.abre };
    }
    for (var k = 1; k <= 7; k++) {
      var nd = H[(d + k) % 7];
      if (nd && !nd.fechado) {
        var label = k === 1 ? "amanhã" : nd.dia.toLowerCase().replace("-feira", "");
        return { open: false, next: label + " às " + nd.abre };
      }
    }
    return { open: false, next: null };
  }

  function renderStatus() {
    var s = openState();
    var today = CFG.horarios[new Date().getDay()];
    $$("[data-status]").forEach(function (el) {
      el.classList.toggle("is-open", s.open);
      el.classList.toggle("is-closed", !s.open);
      el.textContent = s.open ? "Aberto até " + s.until : "Fechado agora";
    });
    var short = $("[data-status-short]");
    short.className = s.open ? "is-open" : "is-closed";
    short.textContent = s.open ? "Aberto agora" : "Fechado agora";
    $("#factHours").textContent = s.open
      ? "Hoje até " + s.until
      : (s.next ? "Abre " + s.next : "Consulte pelo WhatsApp");
    if (!today || today.fechado) {
      if (!s.open) $("#factHours").textContent = "Hoje não abrimos" + (s.next ? " · abre " + s.next : "");
    }

    var warn = $("#closedWarn");
    if (s.open) warn.hidden = true;
    else {
      warn.hidden = false;
      warn.textContent = "Estamos fechados agora" + (s.next ? " e abrimos " + s.next : "") +
        ". Você pode enviar o pedido mesmo assim: respondemos assim que abrirmos.";
    }
  }

  /* ---------- Hero e destaques ---------- */
  function renderHero() {
    var xtudo = findItem("t9") || ALL[0];
    $("#heroArt").innerHTML = Art.burger(xtudo.ing, { label: xtudo.nome });
    $(".hero__tag span").textContent = xtudo.nome;
    $("#heroPrice").textContent = brl(xtudo.precos[0]);
  }

  function renderFeatured() {
    var list = ALL.filter(function (i) { return i.destaque; });
    $("#featured").innerHTML = list.map(function (i) {
      var premium = catOf(i) === "Premium";
      return '<button type="button" class="feat" data-open="' + i.id + '" aria-label="' + esc(i.nome) + ", a partir de " + brl(i.precos[0]) + '. Personalizar e adicionar">' +
        '<span class="tag' + (premium ? " tag--gold" : "") + '">' + icon(premium ? "i-crown" : "i-flame") + (premium ? "Premium" : "Mais pedido") + "</span>" +
        '<div class="feat__art">' + Art.burger(i.ing, { label: i.nome }) + "</div>" +
        "<h3>" + esc(i.nome) + "</h3>" +
        "<p>" + esc(i.desc) + "</p>" +
        '<div class="feat__foot"><div class="feat__price"><small>a partir de</small><b>' + brl(i.precos[0]) + "</b></div>" +
        '<span class="feat__add">' + icon("i-plus") + "</span></div>" +
        "</button>";
    }).join("");
  }

  /* ---------- Cardápio ---------- */
  function itemCard(i, q) {
    var other = state.pao === 0 ? 1 : 0;
    return '<li><button type="button" class="item" data-open="' + i.id + '" aria-label="' + esc(i.nome) + ", " +
      brl(i.precos[state.pao]) + '. Personalizar e adicionar">' +
      '<div class="item__body"><h4>' + highlight(i.nome, q) + "</h4>" +
      "<p>" + highlight(i.desc, q) + "</p>" +
      '<div class="item__price"><b>' + brl(i.precos[state.pao]) + "</b><s>" + MENU.paes[other].toLowerCase() + " " + brl(i.precos[other]) + "</s></div></div>" +
      '<div class="item__art">' + Art.burger(i.ing, { label: i.nome }) + '<span class="item__plus">' + icon("i-plus") + "</span></div>" +
      "</button></li>";
  }

  function renderMenu() {
    var q = norm(state.query.trim());
    var match = function (i) { return !q || norm(i.nome + " " + (i.desc || "")).indexOf(q) > -1; };
    var html = "", any = false;

    CATS.forEach(function (c) {
      var list = MENU[c.key].filter(match);
      if (!list.length) return;
      any = true;
      html += '<section class="cat-sec" id="cat-' + c.key + '" data-cat="' + c.key + '" aria-labelledby="h-' + c.key + '">' +
        '<div class="cat-sec__head"><h3 id="h-' + c.key + '">' + icon(c.icon) + esc(c.nome) + "</h3><span>" + esc(c.sub) + "</span></div>";
      if (c.key === "adicionais") {
        html += '<ul class="extras">' + list.map(function (a) {
          return "<li><span>" + highlight(a.nome, q) + "</span><b>+ " + brl(a.preco) + "</b></li>";
        }).join("") + "</ul>";
      } else {
        html += '<ul class="items">' + list.map(function (i) { return itemCard(i, q); }).join("") + "</ul>";
      }
      html += "</section>";
    });

    $("#menu").innerHTML = html;
    $("#noResults").hidden = any;
    $$(".cat").forEach(function (a) {
      a.hidden = !!q && !document.getElementById("cat-" + a.getAttribute("data-cat"));
    });
    observeSections();
  }

  // Destaca a categoria visível na barra fixa
  var spy;
  function observeSections() {
    if (!("IntersectionObserver" in window)) return;
    if (spy) spy.disconnect();
    spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        var key = e.target.getAttribute("data-cat");
        $$(".cat").forEach(function (a) {
          var on = a.getAttribute("data-cat") === key;
          a.classList.toggle("is-active", on);
          if (on) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
          if (on && a.scrollIntoView && window.innerWidth < 900) {
            var nav = a.parentNode;
            nav.scrollTo({ left: a.offsetLeft - 16, behavior: "smooth" });
          }
        });
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    $$(".cat-sec").forEach(function (s) { spy.observe(s); });
  }

  function setPao(p) {
    state.pao = p;
    $$(".seg--bread button").forEach(function (b) {
      b.setAttribute("aria-checked", String(Number(b.getAttribute("data-pao")) === p));
    });
    renderMenu();
  }

  /* ---------- Modal do item ---------- */
  var lastFocus = null;

  function openModal(id) {
    var item = findItem(id);
    if (!item) return;
    lastFocus = document.activeElement;
    state.modal = { item: item, pao: state.pao, extras: [], qty: 1 };
    $("#mArt").innerHTML = Art.burger(item.ing, { label: item.nome });
    $("#mCat").textContent = catOf(item);
    $("#mTitle").textContent = item.nome;
    $("#mDesc").textContent = item.desc;
    $("#mPrice0").textContent = brl(item.precos[0]);
    $("#mPrice1").textContent = brl(item.precos[1]);
    $$('input[name="mPao"]').forEach(function (r) { r.checked = Number(r.value) === state.pao; });
    $("#mExtras").innerHTML = MENU.adicionais.map(function (a) {
      return '<label class="choice"><input type="checkbox" value="' + a.id + '"><span>' + esc(a.nome) + "</span><b>+ " + brl(a.preco) + "</b></label>";
    }).join("");
    $("#mObs").value = "";
    updateModal();

    var dlg = $("#itemModal");
    dlg.returnValue = "";
    dlg.showModal();
    lockScroll(true);
    $(".sheet__body").scrollTop = 0;
    $("#mAdd").focus();
  }

  function modalUnit() {
    var m = state.modal;
    return m.item.precos[m.pao] + m.extras.reduce(function (s, id) { return s + findExtra(id).preco; }, 0);
  }

  function updateModal() {
    var m = state.modal;
    $("#mQty").textContent = m.qty;
    $("#mMinus").disabled = m.qty <= 1;
    $("#mTotal").textContent = brl(modalUnit() * m.qty);
  }

  function addFromModal() {
    var m = state.modal;
    var obs = $("#mObs").value.trim();
    var extras = m.extras.slice().sort();
    var key = [m.item.id, m.pao, extras.join("+"), obs.toLowerCase()].join("|");
    var line = state.cart.filter(function (l) { return l.key === key; })[0];
    if (line) line.qty += m.qty;
    else state.cart.push({ key: key, id: m.item.id, pao: m.pao, extras: extras, obs: obs, qty: m.qty });
    store(CART_KEY, state.cart);
    renderCart();
    toast(m.qty + "× " + m.item.nome + " adicionado ao pedido");
    var b = $("#openCart");
    b.classList.remove("bump"); void b.offsetWidth; b.classList.add("bump");
  }

  /* ---------- Pedido (carrinho) ---------- */
  function lineUnit(l) {
    return findItem(l.id).precos[l.pao] + l.extras.reduce(function (s, id) { return s + findExtra(id).preco; }, 0);
  }
  function subtotal() { return state.cart.reduce(function (s, l) { return s + lineUnit(l) * l.qty; }, 0); }
  function isDelivery() { return $('input[name="cTipo"]:checked').value === "entrega"; }
  function fee() { return isDelivery() && CFG.taxaEntrega > 0 ? CFG.taxaEntrega : 0; }
  function total() { return subtotal() + fee(); }

  function lineDetail(l) {
    var extras = l.extras.map(function (id) { return findExtra(id).nome; });
    return MENU.paes[l.pao] + (extras.length ? " · + " + extras.join(", ") : "") + (l.obs ? " · Obs.: " + l.obs : "");
  }

  function renderCart() {
    // descarta itens que saíram do cardápio
    state.cart = state.cart.filter(function (l) {
      return findItem(l.id) && l.extras.every(function (id) { return findExtra(id); });
    });
    var n = state.cart.reduce(function (s, l) { return s + l.qty; }, 0);
    var empty = n === 0;

    $("#cartCount").textContent = n;
    $("#cartCount").setAttribute("data-n", n);
    $("#cartBtnTotal").textContent = brl(subtotal());
    $("#openCart").setAttribute("aria-label", "Abrir pedido, " + n + (n === 1 ? " item" : " itens"));
    $("#orderbarN").textContent = n;
    $("#orderbarTotal").textContent = brl(subtotal());
    $("#orderbar").hidden = empty;
    document.body.classList.toggle("has-cart", !empty);

    $("#cartEmpty").hidden = !empty;
    $("#checkout").hidden = empty;
    $("#drawerFoot").hidden = empty;

    $("#cartList").innerHTML = state.cart.map(function (l, i) {
      var item = findItem(l.id);
      return "<li>" +
        '<div class="cart__art">' + Art.burger(item.ing, { label: item.nome }) + "</div>" +
        '<span class="cart__nm">' + esc(item.nome) + "</span>" +
        '<span class="cart__pr">' + brl(lineUnit(l) * l.qty) + "</span>" +
        '<span class="cart__sub">' + esc(lineDetail(l)) + "</span>" +
        '<div class="cart__acts">' +
          '<div class="qty qty--sm" role="group" aria-label="Quantidade de ' + esc(item.nome) + '">' +
            '<button type="button" data-q="-1" data-i="' + i + '" aria-label="Diminuir">' + icon("i-minus") + "</button>" +
            "<span>" + l.qty + "</span>" +
            '<button type="button" data-q="1" data-i="' + i + '" aria-label="Aumentar">' + icon("i-plus") + "</button>" +
          "</div>" +
          '<button type="button" class="cart__rm" data-rm="' + i + '">' + icon("i-trash") + "Remover</button>" +
        "</div></li>";
    }).join("");

    renderTotals();
  }

  function renderTotals() {
    $("#cartSub").textContent = brl(subtotal());
    $("#feeRow").hidden = !isDelivery();
    $("#cartFee").textContent = CFG.taxaEntrega > 0 ? brl(CFG.taxaEntrega) : "a combinar";
    $("#cartTotal").textContent = brl(total()) + (isDelivery() && !(CFG.taxaEntrega > 0) ? " + entrega" : "");
  }

  function lockScroll(on) { document.body.classList.toggle("locked", on); }

  function openCart() {
    lastFocus = document.activeElement;
    closeNav();
    $("#drawer").showModal();
    lockScroll(true);
    renderStatus();
  }
  function closeCart() { $("#drawer").close(); }

  /* ---------- Checkout ---------- */
  function payment() { var r = $('input[name="cPag"]:checked'); return r ? r.value : ""; }

  function syncCheckout() {
    var delivery = isDelivery();
    $("#addrBox").hidden = !delivery;
    var pickup = $("#pickupNote");
    pickup.hidden = delivery || !CFG.endereco;
    if (!pickup.hidden) pickup.textContent = "Retire em: " + CFG.endereco + (CFG.cidade ? " — " + CFG.cidade : "");
    var pag = payment();
    $("#trocoBox").hidden = pag !== "Dinheiro";
    $("#pixBox").hidden = !(pag === "Pix" && CFG.pixChave);
    renderTotals();
  }

  function saveClient() {
    store(CLIENT_KEY, {
      nome: $("#cNome").value.trim(), tipo: $('input[name="cTipo"]:checked').value,
      end: $("#cEnd").value.trim(), ref: $("#cRef").value.trim(), pag: payment()
    });
  }

  function loadClient() {
    var c = store(CLIENT_KEY);
    if (!c) return;
    $("#cNome").value = c.nome || "";
    $("#cEnd").value = c.end || "";
    $("#cRef").value = c.ref || "";
    $$('input[name="cTipo"]').forEach(function (r) { r.checked = r.value === c.tipo; });
    if (!$('input[name="cTipo"]:checked')) $('input[name="cTipo"]').checked = true;
    $$('input[name="cPag"]').forEach(function (r) { if (r.value === c.pag) r.checked = true; });
  }

  function parseMoney(s) {
    var n = parseFloat(String(s).replace(/[^\d,.]/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", "."));
    return isNaN(n) ? null : n;
  }

  function setErr(fieldId, on) { $(fieldId).classList.toggle("err", on); }

  function validate() {
    var firstBad = null;
    var nome = $("#cNome").value.trim();
    setErr("#fNome", !nome);
    if (!nome) firstBad = firstBad || $("#cNome");

    var needAddr = isDelivery() && !$("#cEnd").value.trim();
    setErr("#fEnd", needAddr);
    if (needAddr) firstBad = firstBad || $("#cEnd");

    var trocoRaw = $("#cTroco").value.trim();
    var badTroco = false;
    if (payment() === "Dinheiro" && trocoRaw) {
      var v = parseMoney(trocoRaw);
      badTroco = v === null || v <= total();
      $("#trocoErr").textContent = v === null ? "Digite apenas o valor, ex.: 50" : "O valor deve ser maior que " + brl(total()) + ".";
    }
    setErr("#trocoBox", badTroco);
    if (badTroco) firstBad = firstBad || $("#cTroco");

    if (firstBad) {
      // rola só a área do pedido, sem mexer na página por trás
      var box = $(".drawer__body");
      box.scrollTop += firstBad.closest(".field").getBoundingClientRect().top - box.getBoundingClientRect().top - 12;
      firstBad.focus({ preventScroll: true });
      toast("Confira os campos destacados");
      return false;
    }
    return true;
  }

  function buildMessage() {
    var delivery = isDelivery();
    var L = [];
    L.push("*NOVO PEDIDO · " + CFG.nome.toUpperCase() + "*");
    L.push("");
    L.push("*Cliente:* " + $("#cNome").value.trim());
    L.push("*Tipo:* " + (delivery ? "Entrega" : "Retirada no local"));
    if (delivery) {
      L.push("*Endereço:* " + $("#cEnd").value.trim());
      var ref = $("#cRef").value.trim();
      if (ref) L.push("*Referência:* " + ref);
    }
    L.push("");
    L.push("*Itens:*");
    state.cart.forEach(function (l) {
      var item = findItem(l.id);
      var extras = l.extras.map(function (id) { return findExtra(id).nome; });
      var linha = "• " + l.qty + "x " + item.nome + " (" + MENU.paes[l.pao] + ")";
      if (extras.length) linha += " + " + extras.join(", ");
      L.push(linha + " — " + brl(lineUnit(l) * l.qty));
      if (l.obs) L.push("   _Obs.: " + l.obs + "_");
    });
    L.push("");
    L.push("*Subtotal:* " + brl(subtotal()));
    if (delivery) L.push("*Entrega:* " + (CFG.taxaEntrega > 0 ? brl(CFG.taxaEntrega) : "a combinar"));
    L.push("*Total:* " + brl(total()) + (delivery && !(CFG.taxaEntrega > 0) ? " + entrega" : ""));
    var pag = payment();
    L.push("*Pagamento:* " + pag);
    var troco = parseMoney($("#cTroco").value);
    if (pag === "Dinheiro") L.push(troco ? "*Troco para:* " + brl(troco) : "*Troco:* não precisa");
    return L.join("\n");
  }

  function sendOrder() {
    if (!state.cart.length || !validate()) return;
    saveClient();
    window.open(whatsUrl(buildMessage()), "_blank", "noopener");
    toast("Pedido aberto no WhatsApp. É só enviar!");
  }

  /* ---------- Contato e horários ---------- */
  function renderContact() {
    var rows = [];
    rows.push('<li>' + icon("i-wa", "ic--fill") + '<div><small>WhatsApp</small><a href="' + whatsUrl() + '" target="_blank" rel="noopener">' + esc(CFG.whatsappExibicao) + "</a></div></li>");
    if (CFG.endereco) {
      var addr = esc(CFG.endereco) + (CFG.cidade ? "<br>" + esc(CFG.cidade) : "");
      var maps = CFG.mapsLink || "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(CFG.endereco + " " + (CFG.cidade || ""));
      rows.push("<li>" + icon("i-pin") + '<div><small>Endereço</small><a href="' + esc(maps) + '" target="_blank" rel="noopener">' + addr + "</a></div></li>");
    }
    if (CFG.instagram) {
      rows.push("<li>" + icon("i-insta") + '<div><small>Instagram</small><a href="https://instagram.com/' + esc(CFG.instagram) + '" target="_blank" rel="noopener">@' + esc(CFG.instagram) + "</a></div></li>");
    }
    rows.push("<li>" + icon("i-card") + "<div><small>Pagamento</small>" + CFG.formasPagamento.map(esc).join(" · ") + "</div></li>");
    $("#infoList").innerHTML = rows.join("");

    var today = new Date().getDay();
    // começa na segunda-feira, como as pessoas leem a semana
    var order = [1, 2, 3, 4, 5, 6, 0];
    $("#hoursTable").insertAdjacentHTML("beforeend", "<tbody>" + order.map(function (i) {
      var h = CFG.horarios[i];
      var cls = [i === today ? "today" : "", h.fechado ? "off" : ""].join(" ").trim();
      return '<tr class="' + cls + '"><td>' + esc(h.dia) + "</td><td>" + (h.fechado ? "Fechado" : esc(h.abre) + " às " + esc(h.fecha)) + "</td></tr>";
    }).join("") + "</tbody>");

    $("#factPay").textContent = CFG.formasPagamento.join(", ");
    $("#factFee").textContent = CFG.taxaEntrega > 0 ? "Taxa de entrega " + brl(CFG.taxaEntrega) : "Taxa combinada no WhatsApp";

    $("#payOpts").innerHTML = CFG.formasPagamento.map(function (p, i) {
      return '<label><input type="radio" name="cPag" value="' + esc(p) + '"' + (i === 0 ? " checked" : "") + "><span>" + esc(p) + "</span></label>";
    }).join("");
    $("#pixKey").textContent = CFG.pixChave || "";

    $$("[data-wa]").forEach(function (el) { el.href = whatsUrl("Olá! Vim pelo site da " + CFG.nome + "."); });
  }

  function injectSchema() {
    var days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    var data = {
      "@context": "https://schema.org",
      "@type": "Restaurant",
      name: CFG.nome,
      url: CFG.siteUrl,
      image: CFG.siteUrl + "assets/img/og-image.png",
      telephone: "+" + CFG.whatsapp,
      servesCuisine: "Hambúrguer artesanal",
      priceRange: "R$ 10 – R$ 31",
      acceptsReservations: false,
      paymentAccepted: CFG.formasPagamento.join(", "),
      hasMenu: CFG.siteUrl + "#cardapio",
      openingHoursSpecification: CFG.horarios.map(function (h, i) {
        return h.fechado ? null : { "@type": "OpeningHoursSpecification", dayOfWeek: days[i], opens: h.abre, closes: h.fecha };
      }).filter(Boolean)
    };
    if (CFG.endereco) {
      data.address = { "@type": "PostalAddress", streetAddress: CFG.endereco, addressLocality: "Tauá", addressRegion: "CE", addressCountry: "BR" };
    }
    var s = document.createElement("script");
    s.type = "application/ld+json";
    s.textContent = JSON.stringify(data);
    document.head.appendChild(s);
  }

  /* ---------- Menu mobile ---------- */
  function closeNav() {
    $("#nav").classList.remove("open");
    $("#menuToggle").setAttribute("aria-expanded", "false");
  }

  /* ---------- Eventos ---------- */
  function bind() {
    document.addEventListener("click", function (e) {
      var o = e.target.closest("[data-open]");
      if (o) openModal(o.getAttribute("data-open"));
      if (!e.target.closest("#nav, #menuToggle")) closeNav();
    });

    // busca
    $("#search").addEventListener("input", function () { state.query = this.value; renderMenu(); });
    $("#clearSearch").addEventListener("click", function () {
      $("#search").value = ""; state.query = ""; renderMenu(); $("#search").focus();
    });

    // pão
    $$(".seg--bread button").forEach(function (b) {
      b.addEventListener("click", function () { setPao(Number(b.getAttribute("data-pao"))); });
      b.addEventListener("keydown", function (e) {
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          var p = state.pao === 0 ? 1 : 0;
          setPao(p);
          $('.seg--bread button[data-pao="' + p + '"]').focus();
        }
      });
    });

    // modal do item
    var dlg = $("#itemModal");
    dlg.addEventListener("click", function (e) { if (e.target === dlg) dlg.close("cancel"); });
    dlg.addEventListener("close", function () {
      lockScroll(false);
      if (dlg.returnValue === "add" && state.modal) addFromModal();
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    });
    dlg.addEventListener("change", function (e) {
      if (!state.modal) return;
      if (e.target.name === "mPao") state.modal.pao = Number(e.target.value);
      if (e.target.type === "checkbox") state.modal.extras = $$("#mExtras input:checked").map(function (c) { return c.value; });
      updateModal();
    });
    $("#mMinus").addEventListener("click", function () { state.modal.qty = Math.max(1, state.modal.qty - 1); updateModal(); });
    $("#mPlus").addEventListener("click", function () { state.modal.qty = Math.min(50, state.modal.qty + 1); updateModal(); });

    // pedido
    var drawer = $("#drawer");
    $("#openCart").addEventListener("click", openCart);
    $("#orderbar").addEventListener("click", openCart);
    $("#closeCart").addEventListener("click", closeCart);
    drawer.addEventListener("click", function (e) { if (e.target === drawer) closeCart(); });
    drawer.addEventListener("close", function () {
      lockScroll(false);
      if (lastFocus && lastFocus.focus && document.contains(lastFocus)) lastFocus.focus();
    });
    $("#goMenu").addEventListener("click", function () {
      closeCart();
      document.getElementById("cardapio").scrollIntoView({ behavior: "smooth" });
    });

    $("#cartList").addEventListener("click", function (e) {
      var q = e.target.closest("[data-q]"), r = e.target.closest("[data-rm]");
      var nm;
      if (q) {
        var l = state.cart[Number(q.getAttribute("data-i"))];
        l.qty += Number(q.getAttribute("data-q"));
        if (l.qty < 1) { nm = findItem(l.id).nome; state.cart.splice(state.cart.indexOf(l), 1); }
      } else if (r) {
        nm = findItem(state.cart[Number(r.getAttribute("data-rm"))].id).nome;
        state.cart.splice(Number(r.getAttribute("data-rm")), 1);
      } else return;
      store(CART_KEY, state.cart);
      renderCart();
      if (nm) toast(nm + " removido");
      if (!state.cart.length) $("#goMenu").focus();
    });
    $("#clearCart").addEventListener("click", function () {
      if (confirm("Esvaziar o pedido?")) { state.cart = []; store(CART_KEY, state.cart); renderCart(); $("#goMenu").focus(); }
    });

    // checkout
    $("#checkout").addEventListener("change", syncCheckout);
    $("#checkout").addEventListener("input", function (e) {
      var f = e.target.closest(".field");
      if (f && f.classList.contains("err")) f.classList.remove("err");
    });
    $("#checkout").addEventListener("submit", function (e) { e.preventDefault(); sendOrder(); });
    $("#sendWhats").addEventListener("click", sendOrder);
    $("#copyPix").addEventListener("click", function () {
      if (navigator.clipboard) navigator.clipboard.writeText(CFG.pixChave).then(function () { toast("Chave Pix copiada"); });
    });

    // menu mobile
    $("#menuToggle").addEventListener("click", function () {
      var open = $("#nav").classList.toggle("open");
      this.setAttribute("aria-expanded", String(open));
    });
    $$("#nav a").forEach(function (a) { a.addEventListener("click", closeNav); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeNav(); });

    // atualiza o carrinho se o pedido mudar em outra aba
    window.addEventListener("storage", function (e) {
      if (e.key === CART_KEY) { state.cart = store(CART_KEY) || []; renderCart(); }
    });
  }

  // No celular, o botão flutuante só aparece depois do topo (evita cobrir os botões do início)
  function watchHero() {
    if (!("IntersectionObserver" in window)) return;
    new IntersectionObserver(function (entries) {
      document.body.classList.toggle("at-top", entries[0].isIntersecting);
    }, { threshold: 0 }).observe($(".hero__cta"));
  }

  /* ---------- Início ---------- */
  function init() {
    state.cart = store(CART_KEY) || [];
    renderHero();
    renderFeatured();
    renderMenu();
    renderContact();
    loadClient();
    renderCart();
    syncCheckout();
    renderStatus();
    injectSchema();
    $("#year").textContent = new Date().getFullYear();
    bind();
    watchHero();
    setInterval(renderStatus, 60000);
  }

  init();
})();
