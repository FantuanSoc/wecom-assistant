import crypto from "node:crypto";

export function signWithToken(token: string, timestamp: string, nonce: string, encrypted = ""): string {
  const parts = [token, timestamp, nonce, encrypted].filter(Boolean).sort();
  return crypto.createHash("sha1").update(parts.join("")).digest("hex");
}

export function verifySignature(params: {
  token: string;
  timestamp: string;
  nonce: string;
  msgSignature: string;
  encrypted?: string;
}): boolean {
  const calculated = signWithToken(params.token, params.timestamp, params.nonce, params.encrypted);
  return calculated === params.msgSignature;
}
