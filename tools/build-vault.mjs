// Verschlüsselt private/entruempeln-willhaben.html -> vault.json
// Aufruf:  node tools/build-vault.mjs
// Benutzer stehen in private/users.json:  [{"user":"florian","password":"..."}, ...]
// Der Ordner private/ wird NIE committet (.gitignore).
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { webcrypto as crypto } from "node:crypto";

const ITER = 600000;
const b64 = (u8) => Buffer.from(u8).toString("base64");
const enc = new TextEncoder();

let html = readFileSync("private/entruempeln-willhaben.html", "utf8");
// Optional: Supabase-Abgleich (private/supabase.json: {"url":"https://xyz.supabase.co","key":"<anon/publishable key>","domain":"login.example"})
let sb = null;
if (existsSync("private/supabase.json")) {
  sb = JSON.parse(readFileSync("private/supabase.json", "utf8"));
  const syncJs = readFileSync("tools/sync.js", "utf8");
  const inject = `<script>window.__SB=${JSON.stringify({ url: sb.url, key: sb.key })};</script>\n<script>${syncJs}</script>\n`;
  const i = html.lastIndexOf("</body>");
  html = i >= 0 ? html.slice(0, i) + inject + html.slice(i) : html + inject;
}
const payload = JSON.stringify({ html, sb });
const users = JSON.parse(readFileSync("private/users.json", "utf8"));
if (!users.length) throw new Error("Keine Benutzer in private/users.json");
for (const u of users) {
  if (!u.user || !u.password || u.password.length < 14)
    throw new Error(`Benutzer "${u.user}": Passwort muss mind. 14 Zeichen haben`);
}

const salt = crypto.getRandomValues(new Uint8Array(16));
const rawKey = crypto.getRandomValues(new Uint8Array(32));
const dataKey = await crypto.subtle.importKey("raw", rawKey, "AES-GCM", false, ["encrypt"]);

const dataIv = crypto.getRandomValues(new Uint8Array(12));
const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: dataIv }, dataKey, enc.encode(payload)));

const entries = [];
for (const u of users) {
  const secret = u.user.trim().toLowerCase() + "\n" + u.password;
  const base = await crypto.subtle.importKey("raw", enc.encode(secret), "PBKDF2", false, ["deriveKey"]);
  const kek = await crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: ITER },
    base, { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const wrapped = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, kek, rawKey));
  entries.push({ iv: b64(iv), key: b64(wrapped) });
}
// Reihenfolge mischen, damit nichts über die Benutzer verraten wird
// (Fisher-Yates mit kryptografischem Zufall; sort(() => Math.random() - 0.5) mischt ungleichmäßig)
for (let i = entries.length - 1; i > 0; i--) {
  const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1);
  [entries[i], entries[j]] = [entries[j], entries[i]];
}

const vault = { v: 2, iter: ITER, salt: b64(salt), users: entries, data: { iv: b64(dataIv), ct: b64(ct) } };
writeFileSync("vault.json", JSON.stringify(vault));
console.log(`vault.json geschrieben (${users.length} Benutzer, Supabase: ${sb ? "ja" : "nein"}, ${Math.round(ct.length / 1024)} KB)`);
