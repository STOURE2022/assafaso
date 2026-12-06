import { Hono } from "hono";
import type { Env, Variables } from "../types";

const moi = new Hono<{ Bindings: Env; Variables: Variables }>();

moi.get("/", (c) => {
  const utilisateur = c.get("utilisateur");
  if (!utilisateur) return c.json({ connecte: false });
  return c.json({ connecte: true, utilisateur });
});

export default moi;
