export async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function genererCode6(): string {
  const n = crypto.getRandomValues(new Uint32Array(1))[0]! % 1_000_000;
  return String(n).padStart(6, "0");
}

export function genererJeton(): string {
  const octets = crypto.getRandomValues(new Uint8Array(32));
  return Array.from(octets)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

const PBKDF2_ITERATIONS = 100_000;

function octetsVersHex(octets: Uint8Array): string {
  return Array.from(octets)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function hexVersOctets(hex: string): Uint8Array {
  const octets = new Uint8Array(hex.length / 2);
  for (let i = 0; i < octets.length; i++) octets[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return octets;
}

/** Espace adhérent : mot de passe haché avec sel aléatoire (PBKDF2-SHA256), jamais stocké en clair. */
export async function hacherMotDePasse(motDePasse: string): Promise<string> {
  const sel = crypto.getRandomValues(new Uint8Array(16));
  const cle = await crypto.subtle.importKey("raw", new TextEncoder().encode(motDePasse), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt: sel, iterations: PBKDF2_ITERATIONS, hash: "SHA-256" }, cle, 256);
  return `pbkdf2:${PBKDF2_ITERATIONS}:${octetsVersHex(sel)}:${octetsVersHex(new Uint8Array(bits))}`;
}

export async function verifierMotDePasse(motDePasse: string, hacheStocke: string): Promise<boolean> {
  const parties = hacheStocke.split(":");
  if (parties.length !== 4 || parties[0] !== "pbkdf2") return false;
  const iterations = Number(parties[1]);
  const sel = hexVersOctets(parties[2]!);
  const hacheAttendu = parties[3]!;

  const cle = await crypto.subtle.importKey("raw", new TextEncoder().encode(motDePasse), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt: sel, iterations, hash: "SHA-256" }, cle, 256);
  const hacheCalcule = octetsVersHex(new Uint8Array(bits));

  if (hacheCalcule.length !== hacheAttendu.length) return false;
  let difference = 0;
  for (let i = 0; i < hacheCalcule.length; i++) difference |= hacheCalcule.charCodeAt(i) ^ hacheAttendu.charCodeAt(i);
  return difference === 0;
}

// Sans caractères ambigus (0/O, 1/I/l) : lisible pour être communiqué à l'oral ou par SMS.
const ALPHABET_LISIBLE = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function genererMotDePasseTemporaire(longueur = 8): string {
  const octets = crypto.getRandomValues(new Uint8Array(longueur));
  return Array.from(octets, (o) => ALPHABET_LISIBLE[o % ALPHABET_LISIBLE.length]).join("");
}
