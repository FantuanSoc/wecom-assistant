import crypto from "node:crypto";

function sha1(parts: string[]): string {
  return crypto.createHash("sha1").update(parts.sort().join("")).digest("hex");
}

function decodeAesKey(encodingAesKey: string): Buffer {
  return Buffer.from(`${encodingAesKey}=`, "base64");
}

function pkcs7Unpad(data: Buffer): Buffer {
  const pad = data[data.length - 1];
  if (pad < 1 || pad > 32) return data;
  return data.subarray(0, data.length - pad);
}

function pkcs7Pad(data: Buffer): Buffer {
  const blockSize = 32;
  const pad = blockSize - (data.length % blockSize || blockSize);
  return Buffer.concat([data, Buffer.alloc(pad, pad)]);
}

export function calcMsgSignature(token: string, timestamp: string, nonce: string, encrypted: string): string {
  return sha1([token, timestamp, nonce, encrypted]);
}

export function decryptWeComMessage(params: {
  encodingAesKey: string;
  corpId: string;
  encrypted: string;
}): string {
  const aesKey = decodeAesKey(params.encodingAesKey);
  const iv = aesKey.subarray(0, 16);
  const encryptedBuffer = Buffer.from(params.encrypted, "base64");

  const decipher = crypto.createDecipheriv("aes-256-cbc", aesKey, iv);
  decipher.setAutoPadding(false);
  const decrypted = Buffer.concat([decipher.update(encryptedBuffer), decipher.final()]);
  const plain = pkcs7Unpad(decrypted);

  const content = plain.subarray(16);
  const msgLength = content.readUInt32BE(0);
  const msg = content.subarray(4, 4 + msgLength).toString("utf8");
  const receiveId = content.subarray(4 + msgLength).toString("utf8");

  if (receiveId !== params.corpId) {
    throw new Error("invalid corp id in decrypted message");
  }

  return msg;
}

export function encryptWeComMessage(params: {
  encodingAesKey: string;
  corpId: string;
  plaintext: string;
}): string {
  const aesKey = decodeAesKey(params.encodingAesKey);
  const iv = aesKey.subarray(0, 16);
  const random16 = crypto.randomBytes(16);
  const textBuffer = Buffer.from(params.plaintext, "utf8");

  const msgLength = Buffer.alloc(4);
  msgLength.writeUInt32BE(textBuffer.length, 0);

  const raw = Buffer.concat([random16, msgLength, textBuffer, Buffer.from(params.corpId, "utf8")]);
  const padded = pkcs7Pad(raw);

  const cipher = crypto.createCipheriv("aes-256-cbc", aesKey, iv);
  cipher.setAutoPadding(false);
  const encrypted = Buffer.concat([cipher.update(padded), cipher.final()]);
  return encrypted.toString("base64");
}

export function buildEncryptedXml(params: {
  token: string;
  nonce: string;
  timestamp: string;
  encrypted: string;
}): string {
  const signature = calcMsgSignature(params.token, params.timestamp, params.nonce, params.encrypted);
  return `<xml>
<Encrypt><![CDATA[${params.encrypted}]]></Encrypt>
<MsgSignature><![CDATA[${signature}]]></MsgSignature>
<TimeStamp>${params.timestamp}</TimeStamp>
<Nonce><![CDATA[${params.nonce}]]></Nonce>
</xml>`;
}
