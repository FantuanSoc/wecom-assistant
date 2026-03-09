import type { NextFunction, Request, Response } from "express";
import { config } from "../config.js";

export function requireBearerToken(req: Request, res: Response, next: NextFunction): void {
  const auth = req.header("authorization") ?? "";
  const token = auth.replace(/^Bearer\s+/i, "").trim();

  if (token !== config.apiToken) {
    res.status(401).json({ error: "unauthorized" });
    return;
  }

  next();
}
