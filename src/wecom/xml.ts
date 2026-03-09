function pick(xml: string, tag: string): string {
  const cdataRegex = new RegExp(`<${tag}><!\\[CDATA\\[(.*?)\\]\\]><\\/${tag}>`);
  const plainRegex = new RegExp(`<${tag}>(.*?)<\\/${tag}>`);
  const cdataMatch = xml.match(cdataRegex);
  if (cdataMatch) return cdataMatch[1].trim();
  const plainMatch = xml.match(plainRegex);
  if (plainMatch) return plainMatch[1].trim();
  return "";
}

export type WeComMessage = {
  toUserName: string;
  fromUserName: string;
  msgType: string;
  content: string;
  msgId: string;
  event: string;
  encrypt: string;
};

export function parseIncomingXml(xml: string): WeComMessage {
  return {
    toUserName: pick(xml, "ToUserName"),
    fromUserName: pick(xml, "FromUserName"),
    msgType: pick(xml, "MsgType"),
    content: pick(xml, "Content"),
    msgId: pick(xml, "MsgId"),
    event: pick(xml, "Event"),
    encrypt: pick(xml, "Encrypt")
  };
}

export function buildTextReply(params: {
  toUserName: string;
  fromUserName: string;
  content: string;
}): string {
  const now = Math.floor(Date.now() / 1000);
  return `<xml>
<ToUserName><![CDATA[${params.toUserName}]]></ToUserName>
<FromUserName><![CDATA[${params.fromUserName}]]></FromUserName>
<CreateTime>${now}</CreateTime>
<MsgType><![CDATA[text]]></MsgType>
<Content><![CDATA[${params.content}]]></Content>
</xml>`;
}
