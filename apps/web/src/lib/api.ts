export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const reponse = await fetch(`/api${path}`, {
    credentials: "include",
    headers: { "Content-Type": "application/json", ...(options.headers ?? {}) },
    ...options,
  });
  const donnees = await reponse.json().catch(() => ({}));
  if (!reponse.ok) {
    const message = typeof (donnees as { erreur?: string }).erreur === "string" ? (donnees as { erreur: string }).erreur : "Une erreur est survenue.";
    throw new ApiError(reponse.status, message);
  }
  return donnees as T;
}
