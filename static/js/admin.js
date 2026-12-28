(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var fa = function (v) { return String(v).replace(/\d/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹"[d]; }); };
  var norm = function (s) {
    return String(s || "").toLowerCase()
      .replace(/[يى]/g, "ی").replace(/ك/g, "ک").replace(/\u200c/g, " ")
      .replace(/[۰-۹]/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹".indexOf(d); }).trim();
  };
  var store = {
    get: function (k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} },
    del: function (k) { try { sessionStorage.removeItem(k); } catch (e) {} }
  };
  var leaving = false;

  $$("[data-fa]").forEach(function (el) { el.textContent = fa(el.textContent); });

  /* بازگشت به همان جای صفحه پس از ذخیره */
  var scrollKey = "scroll:" + location.pathname;
  var y = store.get(scrollKey);
  if (y !== null) { window.scrollTo(0, +y); store.del(scrollKey); }

  /* ---------- پنجره تأیید ---------- */
  var confirmBox = $("#confirm");
  function ask(title, text, okLabel, onOk) {
    $("h2", confirmBox).textContent = title;
    $("p", confirmBox).textContent = text;
    var ok = $("[data-ok]", confirmBox);
    ok.textContent = okLabel;
    ok.onclick = function () { confirmBox.close(); onOk(); };
    confirmBox.showModal();
  }
  $("[data-no]", confirmBox).onclick = function () { confirmBox.close(); };

  /* ---------- ارسال فرم‌ها ---------- */
  var maxBytes = +document.body.dataset.maxUpload || 0;
  document.addEventListener("submit", function (e) {
    var form = e.target;
    if (form.dataset.confirm && !form.dataset.confirmed) {
      e.preventDefault();
      ask(form.dataset.confirm, form.dataset.confirmText || "این کار قابل بازگشت نیست.", "بله، حذف شود", function () {
        form.dataset.confirmed = "1";
        form.requestSubmit();
      });
      return;
    }
    var total = 0;
    $$("input[type=file]", form).forEach(function (i) { Array.from(i.files).forEach(function (f) { total += f.size; }); });
    if (maxBytes && total > maxBytes) {
      e.preventDefault();
      toast("حجم فایل‌ها بیشتر از " + fa(Math.round(maxBytes / 1048576)) + " مگابایت است. فایل کوچک‌تری انتخاب کنید.", "error");
      return;
    }
    leaving = true;
    store.set(scrollKey, window.scrollY);
    var b = e.submitter;
    if (b) setTimeout(function () { b.disabled = true; }, 0);
  });
  window.addEventListener("pageshow", function (e) {
    if (e.persisted) { leaving = false; $$("button:disabled").forEach(function (b) { b.disabled = false; }); }
  });

  /* ---------- پیام‌ها ---------- */
  function toast(msg, kind) {
    var t = $("#toast-tpl").content.firstElementChild.cloneNode(true);
    if (kind) t.classList.add(kind);
    $("span", t).textContent = msg;
    $(".toasts").appendChild(t);
    arm(t);
  }
  function arm(t) {
    $("button", t).onclick = function () { t.remove(); };
    if (!t.classList.contains("error") && !t.classList.contains("warning")) setTimeout(function () { t.remove(); }, 4500);
  }
  $$(".toast").forEach(arm);

  /* ---------- کشوی افزودن و ویرایش ---------- */
  function isDirty(form) {
    return $$("input,select,textarea", form).some(function (el) {
      if (el.type === "hidden") return false;
      if (el.type === "file") return el.files.length > 0;
      if (el.type === "checkbox") return el.checked !== el.defaultChecked;
      if (el.tagName === "SELECT") return Array.from(el.options).some(function (o, i) {
        var def = o.defaultSelected || (i === 0 && !Array.from(el.options).some(function (x) { return x.defaultSelected; }));
        return o.selected !== def;
      });
      return el.value !== el.defaultValue;
    });
  }
  function resetForm(form) {
    form.reset();
    $$(".upload", form).forEach(paintUpload);
  }
  function closeDrawer(d) {
    var form = $(".d-form", d);
    var done = function () { resetForm(form); d.close(); };
    if (isDirty(form)) ask("بستن بدون ذخیره؟", "تغییراتی که داده‌اید ذخیره نشده است.", "بستن", done);
    else done();
  }
  function openDrawer(id) {
    var d = document.getElementById(id);
    if (!d) return;
    d.showModal();
    $(".d-body", d).scrollTop = 0;
  }
  $$(".drawer").forEach(function (d) {
    d.addEventListener("cancel", function (e) { e.preventDefault(); closeDrawer(d); });
    d.addEventListener("mousedown", function (e) {
      if (e.target !== d) return;
      var r = d.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right) { e.preventDefault(); closeDrawer(d); }
    });
  });

  document.addEventListener("click", function (e) {
    var el = e.target.closest("[data-open],[data-close],[data-toggle]");
    if (!el) return;
    if (el.dataset.open) openDrawer(el.dataset.open);
    else if (el.hasAttribute("data-close")) closeDrawer(el.closest("dialog"));
    else if (el.dataset.toggle) {
      /* نمایش/پنهان: همان فرم ویرایش با مقدار جدید «فعال» ارسال می‌شود */
      var form = $(".d-form", document.getElementById(el.dataset.toggle));
      resetForm(form);
      var box = $("[name=is_active]", form);
      box.checked = !box.checked;
      if (!form.checkValidity()) { openDrawer(el.dataset.toggle); form.reportValidity(); return; }
      el.setAttribute("aria-checked", box.checked);
      form.requestSubmit();
    }
  });
  if (/[?&]new=1/.test(location.search)) {
    openDrawer("new");
    history.replaceState(null, "", location.pathname);
  }

  /* ---------- بارگذاری تصویر ---------- */
  function paintUpload(box) {
    var input = $("input[type=file]", box), prev = $(".prev", box), name = $(".name", box);
    if (!prev.dataset.orig) { prev.dataset.orig = prev.innerHTML; name.dataset.orig = name.textContent; }
    var f = input.files && input.files[0];
    $("[data-clear]", box).hidden = !f;
    if (!f) { prev.innerHTML = prev.dataset.orig; name.textContent = name.dataset.orig; return; }
    name.textContent = f.name;
    if (f.type.indexOf("image/") === 0) {
      var img = new Image();
      img.alt = "";
      var reader = new FileReader();
      reader.onload = function () { img.src = reader.result; };
      reader.readAsDataURL(f);
      prev.replaceChildren(img);
    } else prev.textContent = "ویدیو";
  }
  $$(".upload").forEach(function (box) {
    var input = $("input[type=file]", box);
    paintUpload(box);
    input.addEventListener("change", function () { paintUpload(box); });
    $("[data-pick]", box).onclick = function () { input.click(); };
    $("[data-clear]", box).onclick = function () { input.value = ""; input.dispatchEvent(new Event("change", { bubbles: true })); };
    ["dragenter", "dragover"].forEach(function (n) {
      box.addEventListener(n, function (e) { e.preventDefault(); box.classList.add("drag"); });
    });
    ["dragleave", "drop"].forEach(function (n) {
      box.addEventListener(n, function (e) { e.preventDefault(); box.classList.remove("drag"); });
    });
    box.addEventListener("drop", function (e) {
      if (e.dataTransfer.files.length) { input.files = e.dataTransfer.files; input.dispatchEvent(new Event("change", { bubbles: true })); }
    });
  });

  /* ---------- جستجو و فیلتر فهرست‌ها ---------- */
  var list = $("[data-list]");
  if (list) {
    var q = $("[data-q]", list), state = "all";
    var apply = function () {
      var term = norm(q.value), n = 0;
      $$("[data-item]", list).forEach(function (it) {
        var show = (!term || norm(it.dataset.text).indexOf(term) > -1) &&
          (state === "all" || it.dataset.state === state);
        it.hidden = !show;
        if (show) n++;
      });
      $$(".group", list).forEach(function (g) { g.hidden = !$("[data-item]:not([hidden])", g); });
      $("[data-none]", list).hidden = n > 0;
      $("[data-count]", list).textContent = fa(n) + " مورد";
    };
    if (q) {
      q.addEventListener("input", apply);
      $$("[data-state-btn]", list).forEach(function (b) {
        b.onclick = function () {
          state = b.dataset.stateBtn;
          $$("[data-state-btn]", list).forEach(function (x) { x.setAttribute("aria-pressed", x === b); });
          apply();
        };
      });
      apply();
    }
  }

  /* ---------- تب‌های تنظیمات ---------- */
  var tabs = $$("[data-tab]");
  if (tabs.length) {
    var alias = { "contact-settings": "contact" };
    var show = function (id) {
      if (!$('[data-tab="' + id + '"]')) id = tabs[0].dataset.tab;
      tabs.forEach(function (t) { t.setAttribute("aria-selected", t.dataset.tab === id); });
      $$("[data-pane]").forEach(function (p) { p.hidden = p.dataset.pane !== id; });
      store.set("settings-tab", id);
      $('[data-tab="' + id + '"]').scrollIntoView({ block: "nearest", inline: "nearest" });
    };
    var fromHash = function () { var h = location.hash.slice(1); return alias[h] || h; };
    tabs.forEach(function (t) {
      t.onclick = function () { show(t.dataset.tab); history.replaceState(null, "", "#" + t.dataset.tab); };
    });
    window.addEventListener("hashchange", function () { show(fromHash()); });
    show(fromHash() || store.get("settings-tab"));
    /* اگر خطای فرم در تب پنهان باشد، همان تب باز می‌شود */
    document.addEventListener("invalid", function (e) {
      var p = e.target.closest("[data-pane]");
      if (p && p.hidden) { show(p.dataset.pane); setTimeout(function () { e.target.reportValidity(); }, 0); }
    }, true);
  }

  /* ---------- نوار ذخیره ---------- */
  var page = $("form[data-track]");
  if (page) {
    var bar = $(".savebar", page), label = $(".state", bar), idle = label.textContent;
    var check = function () {
      var d = isDirty(page);
      bar.classList.toggle("dirty", d);
      label.textContent = d ? "تغییرات ذخیره‌نشده دارید" : idle;
      $("[data-revert]", bar).hidden = !d;
    };
    page.addEventListener("input", check);
    page.addEventListener("change", check);
    $("[data-revert]", bar).onclick = function () { resetForm(page); check(); };
    window.addEventListener("beforeunload", function (e) {
      if (!leaving && isDirty(page)) { e.preventDefault(); e.returnValue = ""; }
    });
    document.addEventListener("keydown", function (e) {
      if ((e.ctrlKey || e.metaKey) && e.code === "KeyS") { e.preventDefault(); page.requestSubmit(); }
    });
  }

  /* ---------- ترجمه‌ها ---------- */
  var tr = $("#tr-table");
  if (tr) {
    var tq = $("#tr-q"), tg = $("#tr-group"), te = $("#tr-empty");
    var filter = function () {
      var term = norm(tq.value), n = 0;
      $$("tbody tr", tr).forEach(function (row) {
        var inputs = $$("input", row);
        var text = row.dataset.key + " " + inputs.map(function (i) { return i.value; }).join(" ");
        var ok = (!term || norm(text).indexOf(term) > -1) &&
          (!tg.value || row.dataset.group === tg.value) &&
          (!te.checked || inputs.some(function (i) { return !i.value.trim(); }));
        row.hidden = !ok;
        if (ok) n++;
      });
      $("#tr-count").textContent = fa(n) + " عبارت";
      $("#tr-none").hidden = n > 0;
    };
    [tq, tg, te].forEach(function (el) {
      el.addEventListener("input", function (e) { e.stopPropagation(); filter(); });
      el.addEventListener("change", function (e) { e.stopPropagation(); });
      el.addEventListener("keydown", function (e) { if (e.key === "Enter") e.preventDefault(); });
    });
    filter();
  }

  /* ---------- رمز عبور ---------- */
  var np = $("[name=new_password]"), cp = $("[name=confirm_password]");
  if (np && cp) {
    var match = function () { cp.setCustomValidity(cp.value && cp.value !== np.value ? "تکرار رمز با رمز جدید یکسان نیست." : ""); };
    np.addEventListener("input", match);
    cp.addEventListener("input", match);
    $("#show-pass").onchange = function (e) {
      $$("[data-pass]").forEach(function (i) { i.type = e.target.checked ? "text" : "password"; });
    };
  }

  /* ---------- منوی موبایل و پرش سریع ---------- */
  $("[data-menu]").onclick = function () { document.body.classList.add("menu"); };
  $(".scrim").onclick = function () { document.body.classList.remove("menu"); };

  var pal = $("#palette"), pi = $("input", pal), ul = $("ul", pal), sel = 0;
  var links = $$(".nav a").map(function (a) { return { href: a.href, html: a.innerHTML, text: a.textContent }; });
  var draw = function () {
    var term = norm(pi.value);
    var found = links.filter(function (l) { return norm(l.text).indexOf(term) > -1; });
    sel = Math.max(0, Math.min(sel, found.length - 1));
    ul.innerHTML = found.length ? found.map(function (l, i) {
      return '<li><a href="' + l.href + '"' + (i === sel ? ' class="sel"' : "") + ">" + l.html + "</a></li>";
    }).join("") : '<li class="none">بخشی با این نام پیدا نشد.</li>';
    var s = $(".sel", ul);
    if (s) s.scrollIntoView({ block: "nearest" });
  };
  var openPal = function () {
    if ($("dialog[open]")) return;
    pi.value = ""; sel = 0; draw(); pal.showModal(); pi.focus();
  };
  $("[data-jump]").onclick = openPal;
  pi.addEventListener("input", function () { sel = 0; draw(); });
  pi.addEventListener("keydown", function (e) {
    if (e.key === "ArrowDown") { e.preventDefault(); sel++; draw(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); sel--; draw(); }
    else if (e.key === "Enter") { e.preventDefault(); var s = $(".sel", ul); if (s) location.href = s.href; }
  });
  ul.addEventListener("click", function (e) { if (e.target.closest("a")) pal.close(); });
  pal.addEventListener("click", function (e) { if (e.target === pal) pal.close(); });
  document.addEventListener("keydown", function (e) {
    if ((e.ctrlKey || e.metaKey) && e.code === "KeyK") { e.preventDefault(); openPal(); }
    if (e.key === "Escape") document.body.classList.remove("menu");
  });
})();
