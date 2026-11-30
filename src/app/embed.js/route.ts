import { config } from "@/lib/config";
import { consentText } from "@/lib/flow-defaults";

// Drop-in signup form: <script src="https://your-app/embed.js" data-title="..." async></script>
export function GET() {
  const js = `(function () {
  var s = document.currentScript;
  var api = ${JSON.stringify(config.appUrl + "/api/subscribe")};
  var consent = ${JSON.stringify(consentText())};
  var title = (s && s.getAttribute("data-title")) || "Get texts about new drops";
  var box = document.createElement("div");
  box.style.cssText = "font:14px/1.4 system-ui,sans-serif;max-width:360px;padding:16px;border:1px solid #ddd;border-radius:10px;background:#fff;color:#111";
  box.innerHTML = '<strong style="display:block;margin-bottom:8px"></strong>' +
    '<form><input name="phone" type="tel" required placeholder="Mobile number" style="width:100%;padding:8px;margin-bottom:8px;box-sizing:border-box">' +
    '<label style="display:flex;gap:6px;font-size:11px;color:#555;margin-bottom:8px"><input type="checkbox" name="consent" required><span></span></label>' +
    '<button style="width:100%;padding:9px;border:0;border-radius:6px;background:#111;color:#fff;cursor:pointer">Sign up</button></form>';
  box.querySelector("strong").textContent = title;
  box.querySelector("label span").textContent = consent;
  var form = box.querySelector("form");
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var tz = ""; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (_) {}
    fetch(api, { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone: form.phone.value, consent: form.consent.checked, timezone: tz, source: "form:embed" }) })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (x) { box.textContent = x.ok ? "Check your phone and reply Y to confirm." : (x.j.error || "Something went wrong"); });
  });
  (s && s.parentNode ? s.parentNode.insertBefore(box, s) : document.body.appendChild(box));
})();`;
  return new Response(js, { headers: { "Content-Type": "application/javascript; charset=utf-8", "Cache-Control": "public, max-age=300" } });
}
