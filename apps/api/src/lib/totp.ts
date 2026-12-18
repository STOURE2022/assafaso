/**
 * TOTP (RFC 6238, HMAC-SHA1, 6 chiffres, pas de 30s) — compatible Google
 * Authenticator / Microsoft Authenticator. Implémenté avec Web Crypto
 * (disponible nativement sur Cloudflare Workers), sans dépendance externe.
 */
const ALPHABET_BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const PERIODE_SECONDES = 30;
const CHIFFRES = 6;

function base32Encoder(octets: Uint8Array): string {
  let bits = "";
  for (const o of octets) bits += o.toString(2).padStart(8, "0");

  let resultat = "";
  for (let i = 0; i + 5 <= bits.length; i += 5) {
    resultat += ALPHABET_BASE32[parseInt(bits.slice(i, i + 5), 2)];
  }
  const reste = bits.length % 5;
  if (reste !== 0) {
    resultat += ALPHABET_BASE32[parseInt(bits.slice(bits.length - reste).padEnd(5, "0"), 2)];
  }
  return resultat;
}

function base32Decoder(base32: string): Uint8Array {
  const propre = base32.toUpperCase().replace(/[^A-Z2-7]/g, "");
  let bits = "";
  for (const caractere of propre) {
    const valeur = ALPHABET_BASE32.indexOf(caractere);
    if (valeur === -1) continue;
    bits += valeur.toString(2).padStart(5, "0");
  }
  const octets: number[] = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) octets.push(parseInt(bits.slice(i, i + 8), 2));
  return new Uint8Array(octets);
}

function compteurVersOctets(compteur: number): Uint8Array {
  const octets = new Uint8Array(8);
  let valeur = BigInt(compteur);
  for (let i = 7; i >= 0; i--) {
    octets[i] = Number(valeur & 0xffn);
    valeur >>= 8n;
  }
  return octets;
}

async function genererCodeHotp(secretOctets: Uint8Array, compteur: number): Promise<string> {
  const cle = await crypto.subtle.importKey("raw", secretOctets as BufferSource, { name: "HMAC", hash: "SHA-1" }, false, ["sign"]);
  const signature = new Uint8Array(await crypto.subtle.sign("HMAC", cle, compteurVersOctets(compteur)));

  const decalage = signature[signature.length - 1]! & 0x0f;
  const code =
    ((signature[decalage]! & 0x7f) << 24) |
    ((signature[decalage + 1]! & 0xff) << 16) |
    ((signature[decalage + 2]! & 0xff) << 8) |
    (signature[decalage + 3]! & 0xff);

  return String(code % 10 ** CHIFFRES).padStart(CHIFFRES, "0");
}

/** Secret partagé de 160 bits (20 octets), encodé en base32 — format standard des apps d'authentification. */
export function genererSecretTotp(): string {
  return base32Encoder(crypto.getRandomValues(new Uint8Array(20)));
}

/** URI `otpauth://` à encoder en QR code : Google/Microsoft Authenticator le reconnaissent nativement. */
export function urlProvisionnementTotp(email: string, secret: string, emetteur = "ASOFASO"): string {
  const libelle = encodeURIComponent(`${emetteur}:${email}`);
  return `otpauth://totp/${libelle}?secret=${secret}&issuer=${encodeURIComponent(emetteur)}&algorithm=SHA1&digits=${CHIFFRES}&period=${PERIODE_SECONDES}`;
}

/**
 * Accepte le pas de temps courant et un pas avant/après (fenêtre de tolérance
 * par défaut ±30s) pour absorber le décalage d'horloge entre le téléphone et
 * le serveur — sans quoi un code saisi pile au changement de fenêtre échouerait.
 */
export async function verifierCodeTotp(secretBase32: string, code: string, fenetre = 1): Promise<boolean> {
  const codeNettoye = code.trim();
  if (!/^\d{6}$/.test(codeNettoye)) return false;

  const secretOctets = base32Decoder(secretBase32);
  const compteurActuel = Math.floor(Date.now() / 1000 / PERIODE_SECONDES);

  for (let delta = -fenetre; delta <= fenetre; delta++) {
    if ((await genererCodeHotp(secretOctets, compteurActuel + delta)) === codeNettoye) return true;
  }
  return false;
}
