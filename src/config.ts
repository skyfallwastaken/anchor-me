function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function optional(name: string): string | undefined {
  const value = process.env[name];
  return value && value.length > 0 ? value : undefined;
}

export const config = {
  slack: {
    clientId: required("SLACK_CLIENT_ID"),
    clientSecret: required("SLACK_CLIENT_SECRET"),
    signingSecret: required("SLACK_SIGNING_SECRET"),
    stateSecret: process.env.SLACK_STATE_SECRET || "anchor-me-state-secret",
    botScopes: [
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
    ],
    userToken: optional("SLACK_USER_TOKEN"),
    xoxcToken: optional("SLACK_XOXC_TOKEN"),
    xoxdToken: optional("SLACK_XOXD_TOKEN"),
  },
  port: Number(process.env.PORT || 3000),
  databasePath: process.env.DATABASE_PATH || "anchor-me.sqlite",
};
