import { type } from "arktype";

const env = type({
  SLACK_CLIENT_ID: "string > 0",
  SLACK_CLIENT_SECRET: "string > 0",
  SLACK_SIGNING_SECRET: "string > 0",
  "SLACK_STATE_SECRET?": "string > 0",
  "SLACK_XOXC_TOKEN?": "string > 0",
  "SLACK_XOXD_TOKEN?": "string > 0",
  "PORT?": /^\d+$/,
  "DATABASE_PATH?": "string > 0",
});

const result = env(process.env);
if (result instanceof type.errors) {
  throw new Error(`Invalid environment:\n${result.summary}`);
}

export const BOT_SCOPES = [
  "commands",
  "chat:write",
  "chat:write.public",
  "chat:write.customize",
  "channels:join",
  "channels:history",
  "channels:read",
  "groups:history",
  "groups:read",
  "pins:write",
  "users:read",
];

export const USER_SCOPES = ["chat:write", "pins:write"];

export const config = {
  slack: {
    clientId: result.SLACK_CLIENT_ID,
    clientSecret: result.SLACK_CLIENT_SECRET,
    signingSecret: result.SLACK_SIGNING_SECRET,
    stateSecret: result.SLACK_STATE_SECRET ?? "anchor-me-state-secret",
    adminXoxc: result.SLACK_XOXC_TOKEN,
    adminXoxd: result.SLACK_XOXD_TOKEN,
  },
  port: result.PORT ? Number(result.PORT) : 3000,
  databasePath: result.DATABASE_PATH ?? "anchor-me.sqlite",
  installUrl: "https://anchor-me.skyfall.dev/slack/install",
} as const;
