import express from "express";
import { config } from "./config.js";
import { requireBearerToken } from "./api/auth.js";
import { todoRouter } from "./api/todos.js";
import { buildTextReply, parseIncomingXml } from "./wecom/xml.js";
import { verifySignature } from "./wecom/signature.js";
import { handleCommand } from "./wecom/command.js";
import { pushMorningSummary, startMorningPush } from "./scheduler/morning.js";
import {
  buildEncryptedXml,
  calcMsgSignature,
  decryptWeComMessage,
  encryptWeComMessage
} from "./wecom/crypto.js";

const app = express();

app.use(express.json());
app.use(express.text({ type: ["text/xml", "application/xml", "text/plain"] }));

app.get("/health", (_req, res) => {
  res.json({ ok: true, now: new Date().toISOString() });
});

app.get("/wecom/callback", (req, res) => {
  const msgSignature = String(req.query.msg_signature ?? "");
  const timestamp = String(req.query.timestamp ?? "");
  const nonce = String(req.query.nonce ?? "");
  const echostr = String(req.query.echostr ?? "");

  if (!msgSignature || !timestamp || !nonce || !echostr) {
    res.status(400).send("missing query");
    return;
  }

  const ok = verifySignature({
    token: config.wecom.token,
    timestamp,
    nonce,
    msgSignature,
    encrypted: echostr
  });

  if (!ok) {
    res.status(401).send("invalid signature");
    return;
  }

  try {
    const plainEcho = decryptWeComMessage({
      encodingAesKey: config.wecom.encodingAesKey,
      corpId: config.wecom.corpId,
      encrypted: echostr
    });
    res.send(plainEcho);
  } catch (err) {
    console.error("[wecom] verify decrypt failed", err);
    res.status(400).send("decrypt failed");
  }
});

app.post("/wecom/callback", (req, res) => {
  const msgSignature = String(req.query.msg_signature ?? "");
  const timestamp = String(req.query.timestamp ?? "");
  const nonce = String(req.query.nonce ?? "");

  if (!msgSignature || !timestamp || !nonce) {
    res.status(400).send("missing query");
    return;
  }

  const body = String(req.body ?? "");
  const outer = parseIncomingXml(body);

  const ok = verifySignature({
    token: config.wecom.token,
    timestamp,
    nonce,
    msgSignature,
    encrypted: outer.encrypt
  });

  if (!ok) {
    res.status(401).send("invalid signature");
    return;
  }

  if (!outer.encrypt) {
    res.status(400).send("missing encrypt");
    return;
  }

  let innerXml = "";
  try {
    innerXml = decryptWeComMessage({
      encodingAesKey: config.wecom.encodingAesKey,
      corpId: config.wecom.corpId,
      encrypted: outer.encrypt
    });
  } catch (err) {
    console.error("[wecom] decrypt message failed", err);
    res.status(400).send("decrypt failed");
    return;
  }

  const message = parseIncomingXml(innerXml);

  if (message.msgType !== "text") {
    res.send("success");
    return;
  }

  const replyText = handleCommand(message.content);
  const replyPlainXml = buildTextReply({
    toUserName: message.fromUserName,
    fromUserName: message.toUserName,
    content: replyText
  });

  const outTimestamp = String(Math.floor(Date.now() / 1000));
  const outNonce = Math.random().toString(36).slice(2, 12);
  const encryptedReply = encryptWeComMessage({
    encodingAesKey: config.wecom.encodingAesKey,
    corpId: config.wecom.corpId,
    plaintext: replyPlainXml
  });

  const signed = calcMsgSignature(config.wecom.token, outTimestamp, outNonce, encryptedReply);
  const xml = buildEncryptedXml({
    token: config.wecom.token,
    timestamp: outTimestamp,
    nonce: outNonce,
    encrypted: encryptedReply
  });

  if (!signed) {
    res.status(500).send("sign failed");
    return;
  }

  res.type("application/xml").send(xml);
});

app.use("/api/todos", requireBearerToken, todoRouter);

app.post("/api/push/morning", requireBearerToken, async (_req, res) => {
  await pushMorningSummary();
  res.json({ ok: true });
});

app.listen(config.port, () => {
  console.log(`[server] listening on :${config.port}`);
  startMorningPush();
});
