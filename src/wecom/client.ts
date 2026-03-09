import { config } from "../config.js";

type TokenCache = { token: string; expireAt: number };
let accessTokenCache: TokenCache | null = null;

async function getAccessToken(): Promise<string> {
  const now = Date.now();
  if (accessTokenCache && accessTokenCache.expireAt > now + 60_000) {
    return accessTokenCache.token;
  }

  const url = `https://qyapi.weixin.qq.com/cgi-bin/gettoken?corpid=${config.wecom.corpId}&corpsecret=${config.wecom.secret}`;
  const res = await fetch(url);
  const data = (await res.json()) as { errcode: number; errmsg: string; access_token?: string; expires_in?: number };

  if (data.errcode !== 0 || !data.access_token || !data.expires_in) {
    throw new Error(`getAccessToken failed: ${JSON.stringify(data)}`);
  }

  accessTokenCache = {
    token: data.access_token,
    expireAt: now + data.expires_in * 1000
  };

  return data.access_token;
}

export async function sendTextMessage(toUser: string, content: string): Promise<void> {
  const token = await getAccessToken();
  const url = `https://qyapi.weixin.qq.com/cgi-bin/message/send?access_token=${token}`;

  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      touser: toUser,
      msgtype: "text",
      agentid: config.wecom.agentId,
      text: { content },
      safe: 0,
      enable_id_trans: 0,
      enable_duplicate_check: 1,
      duplicate_check_interval: 1800
    })
  });

  const data = (await res.json()) as { errcode: number; errmsg: string };
  if (data.errcode !== 0) {
    throw new Error(`sendTextMessage failed: ${JSON.stringify(data)}`);
  }
}
