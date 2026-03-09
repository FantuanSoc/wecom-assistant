import dotenv from "dotenv";

dotenv.config();

function required(name: string): string {
  const value = process.env[name];
  if (!value || value.trim() === "") {
    throw new Error(`Missing required env var: ${name}`);
  }
  return value;
}

export const config = {
  port: Number(process.env.PORT ?? 3000),
  tz: process.env.TZ ?? "Asia/Shanghai",
  dbPath: process.env.DB_PATH ?? "./assistant.db",
  apiToken: required("API_TOKEN"),

  wecom: {
    corpId: required("WECOM_CORP_ID"),
    agentId: Number(required("WECOM_AGENT_ID")),
    secret: required("WECOM_SECRET"),
    token: required("WECOM_TOKEN"),
    encodingAesKey: required("WECOM_ENCODING_AES_KEY"),
    ownerUserId: required("WECOM_OWNER_USER_ID")
  },

  enableMorningPush: (process.env.ENABLE_MORNING_PUSH ?? "false").toLowerCase() === "true"
};
