/**
 * Service binding vers apps/api (voir wrangler.toml) : un fetch() direct
 * depuis le Worker vers l'URL publique d'un autre Worker du même compte
 * (asofaso-api.workers.dev) est bloqué par Cloudflare (erreur 1042) ; le
 * binding permet l'appel sans passer par l'internet public.
 */
declare global {
  interface CloudflareEnv {
    API: Fetcher;
  }
}

export {};
