/* Webová kopie pro mobil: data jsou zašifrovaná (AES-256-GCM). Klíč je v odkazu z e-mailu za znakem #,
   prohlížeč ho tedy nikam neposílá; po prvním otevření si ho pamatuje jen tohle zařízení. */
(() => {
  const m = location.hash.match(/^#k=([\w-]{43})(\/.*)?$/);
  if (m) { try { localStorage.setItem("pr_key", m[1]); } catch (e) { /* soukromé okno */ } window.PR_KEY = m[1]; history.replaceState(null, "", "#" + (m[2] || "/home")); }
  document.documentElement.classList.add("ro");
  const bytes = s => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
  const stop = (h, t) => { document.getElementById("main").innerHTML = `<div class="hello"><h1>${h}</h1><p class="meta">${t}</p></div>`; return new Promise(() => {}); };
  window.MOBILE = { async load() {
    let k = window.PR_KEY; try { k = k || localStorage.getItem("pr_key"); } catch (e) { /* nic */ }
    if (!k) return stop("Otevřete aplikaci z e-mailu", "Tlačítko „Otevřít aplikaci“ v posledním e-mailu ji na tomhle zařízení odemkne. Příště už to nebude potřeba.");
    let buf; try { const r = await fetch("data.bin", { cache: "no-cache" }); if (!r.ok) throw 0; buf = await r.arrayBuffer(); }
    catch (e) { if (window.PR_OK) throw e; return stop("Data se nepodařilo stáhnout", "Zkontrolujte připojení a zkuste stránku obnovit."); }
    try {
      const key = await crypto.subtle.importKey("raw", bytes(k), "AES-GCM", false, ["decrypt"]);
      const gz = await crypto.subtle.decrypt({ name: "AES-GCM", iv: buf.slice(0, 12) }, key, buf.slice(12));
      const d = JSON.parse(await new Response(new Blob([gz]).stream().pipeThrough(new DecompressionStream("gzip"))).text());
      window.PR_OK = true; return d;
    } catch (e) { return stop("Odkaz už neplatí", "Otevřete aplikaci tlačítkem z nejnovějšího e-mailu."); }
  } };
})();
