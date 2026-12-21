// Verschlüsselt private/entruempeln-willhaben.html -> vault.json
// Aufruf:  node tools/build-vault.mjs
// Benutzer stehen in private/users.json:  [{"user":"florian","password":"..."}, ...]
// Der Ordner private/ wird NIE committet (.gitignore).
import { readFileSync, writeFileSync } from "node:fs";
import { webcrypto as crypto } from "node:crypto";

const ITER = 600000;
const b64 = (u8) => Buffer.from(u8).toString("base64");
const enc = new TextEncoder();

const html = readFileSync("private/entruempeln-willhaben.html", "utf8");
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
const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: dataIv }, dataKey, enc.encode(html)));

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
entries.sort(() => Math.random() - 0.5);

const vault = { v: 1, iter: ITER, salt: b64(salt), users: entries, data: { iv: b64(dataIv), ct: b64(ct) } };
writeFileSync("vault.json", JSON.stringify(vault));
console.log(`vault.json geschrieben (${users.length} Benutzer, ${Math.round(ct.length / 1024)} KB)`);
