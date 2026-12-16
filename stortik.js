(function () {
  "use strict";
  document.documentElement.classList.add("js");

  var KEY = "stortik-cart";
  var FREE_FROM = 15000; 
  var DELIVERY = 1500;

  function load() {
    try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; }
  }
  function save(c) {
    try { localStorage.setItem(KEY, JSON.stringify(c)); } catch (e) {}
    updateBadge();
  }
  function fmt(n) { return n.toLocaleString("ru-RU") + " ₸"; }
  function count(c) { return c.reduce(function (s, i) { return s + i.qty; }, 0); }
  function plural(n, a, b, c) {
    var m = n % 100, d = n % 10;
    if (m > 10 && m < 20) return c;
    return d === 1 ? a : d >= 2 && d <= 4 ? b : c;
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  function updateBadge(bump) {
    var n = count(load());
    document.querySelectorAll(".badge").forEach(function (b) {
      b.textContent = n;
      b.hidden = n === 0;
      if (bump) { b.classList.add("bump"); setTimeout(function () { b.classList.remove("bump"); }, 300); }
    });
  }

  function reveal() {
    var els = document.querySelectorAll(".reveal");
    if (!("IntersectionObserver" in window)) { els.forEach(function (e) { e.classList.add("in"); }); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); }
      });
    }, { threshold: 0.12 });
    els.forEach(function (e, i) { e.style.transitionDelay = (i % 3) * 80 + "ms"; io.observe(e); });
  }

  var toastTimer;
  function toast(name) {
    var t = document.getElementById("toast");
    if (!t) return;
    t.querySelector("span").innerHTML = esc(name) + " в корзине · <a href=\"korzina.html\">Открыть</a>";
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove("show"); }, 2600);
  }

  function initCatalog() {
    document.querySelectorAll(".item__buy").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var it = btn.closest(".item");
        var cart = load();
        var id = it.dataset.id;
        var found = cart.filter(function (p) { return p.id === id; })[0];
        if (found) found.qty += 1;
        else cart.push({ id: id, name: it.dataset.name, price: Number(it.dataset.price), img: it.dataset.img, qty: 1 });
        save(cart);
        updateBadge(true);
        toast(it.dataset.name);
        btn.textContent = "Добавлено ✓";
        btn.classList.add("done");
        setTimeout(function () { btn.textContent = "В корзину"; btn.classList.remove("done"); }, 1400);
      });
    });

    var all = document.querySelectorAll(".item__info");
    all.forEach(function (d) {
      d.addEventListener("toggle", function () {
        if (d.open) all.forEach(function (o) { if (o !== d) o.open = false; });
      });
    });
  }

  function initCart() {
    var root = document.getElementById("cart");
    var sub = document.getElementById("cart-sub");
    var clearBtn = document.getElementById("clear");
    var modal = document.getElementById("modal");

    function render() {
      var cart = load();
      var n = count(cart);
      clearBtn.hidden = cart.length === 0;

      if (!cart.length) {
        sub.textContent = "";
        root.innerHTML =
          '<div class="empty"><div class="empty__mark"></div>' +
          "<h2>Ваша корзина пуста</h2>" +
          "<p>Похоже, вы ещё ничего не добавили.</p>" +
          '<a href="stortik-catalog.html" class="btn">Перейти в каталог →</a></div>';
        return;
      }

      var sum = cart.reduce(function (s, i) { return s + i.price * i.qty; }, 0);
      var ship = sum >= FREE_FROM ? 0 : DELIVERY;
      var left = Math.max(0, FREE_FROM - sum);
      sub.textContent = n + " " + plural(n, "товар", "товара", "товаров");

      var items = cart.map(function (i) {
        return '<div class="cart-item" data-id="' + esc(i.id) + '">' +
          '<div class="cart-item__pic"><img src="' + esc(i.img) + '" alt=""></div>' +
          '<div class="cart-item__info"><h3>' + esc(i.name) + "</h3>" +
          '<div class="cart-item__unit">' + fmt(i.price) + " за шт.</div>" +
          '<div class="qty"><button type="button" data-act="dec" aria-label="Меньше">−</button>' +
          "<span>" + i.qty + '</span><button type="button" data-act="inc" aria-label="Больше">+</button></div></div>' +
          '<div class="cart-item__side"><div class="cart-item__sum">' + fmt(i.price * i.qty) + "</div>" +
          '<button type="button" class="remove" data-act="del">Удалить</button></div></div>';
      }).join("");

      root.innerHTML =
        '<div class="products">' + items + "</div>" +
        '<aside class="summary"><h2>Ваш заказ<span>.</span></h2>' +
        '<div class="summary-row"><span>Товары (' + n + ")</span><b>" + fmt(sum) + "</b></div>" +
        '<div class="summary-row"><span>Доставка</span><b class="' + (ship ? "" : "free") + '">' + (ship ? fmt(ship) : "Бесплатно") + "</b></div>" +
        '<div class="ship">' + (left ? "Добавьте ещё на " + fmt(left) + " — доставим бесплатно" : "Бесплатная доставка включена") +
        '<div class="ship__bar"><i style="width:' + Math.min(100, Math.round(sum / FREE_FROM * 100)) + '%"></i></div></div>' +
        '<div class="total"><span>Итого</span><strong>' + fmt(sum + ship) + "</strong></div>" +
        '<button type="button" class="btn order-btn" id="order">Оформить заказ</button>' +
        '<a href="stortik-catalog.html" class="summary__back">← Продолжить покупки</a></aside>';
    }

    root.addEventListener("click", function (e) {
      var b = e.target.closest("[data-act]");
      if (b) {
        var row = b.closest(".cart-item");
        var cart = load();
        var it = cart.filter(function (p) { return p.id === row.dataset.id; })[0];
        if (!it) return;
        if (b.dataset.act === "inc") it.qty += 1;
        if (b.dataset.act === "dec" && it.qty > 1) it.qty -= 1;
        if (b.dataset.act === "del") {
          cart = cart.filter(function (p) { return p !== it; });
          row.classList.add("leaving");
          setTimeout(function () { save(cart); render(); }, 280);
          return;
        }
        save(cart); render();
        return;
      }
      if (e.target.id === "order") {
        save([]);
        render();
        modal.classList.add("show");
        modal.setAttribute("aria-hidden", "false");
      }
    });

    clearBtn.addEventListener("click", function () {
      if (confirm("Очистить корзину?")) { save([]); render(); }
    });
    modal.addEventListener("click", function (e) {
      if (e.target === modal) { modal.classList.remove("show"); modal.setAttribute("aria-hidden", "true"); }
    });
    window.addEventListener("storage", function () { render(); updateBadge(); });

    render();
  }

  function initBannerZoom() {
    var pic = document.querySelector(".banner__img");
    if (!pic) return;
    var box = document.createElement("div");
    box.className = "lightbox";
    box.setAttribute("aria-hidden", "true");
    box.innerHTML = '<button type="button" class="lightbox__close" aria-label="Закрыть">×</button>' +
      '<img src="img/secret.jpeg" alt="">';
    document.body.appendChild(box);

    function open() { box.classList.add("show"); box.setAttribute("aria-hidden", "false"); document.body.style.overflow = "hidden"; }
    function close() { box.classList.remove("show"); box.setAttribute("aria-hidden", "true"); document.body.style.overflow = ""; }

    pic.addEventListener("click", open);
    box.querySelector(".lightbox__close").addEventListener("click", close);
    box.addEventListener("click", function (e) { if (e.target === box) close(); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") close(); });
  }

  document.addEventListener("DOMContentLoaded", function () {
    updateBadge();
    reveal();
    if (document.querySelector(".item__buy")) initCatalog();
    initBannerZoom();
    if (document.getElementById("cart")) initCart();
  });
})();