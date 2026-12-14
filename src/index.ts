import { App } from "@slack/bolt";
import type { Installation, InstallationQuery } from "@slack/bolt";
import { config } from "./config.ts";
import { anchorCommand } from "./commands/anchor.ts";
import { messageEvent } from "./events/message.ts";
import { configureAnchorView } from "./views/configureAnchor.ts";
import {
  deleteInstallation,
  fetchInstallation,
  storeInstallation,
} from "./store.ts";

const app = new App({
  signingSecret: config.slack.signingSecret,
  clientId: config.slack.clientId,
  clientSecret: config.slack.clientSecret,
  stateSecret: config.slack.stateSecret,
  scopes: config.slack.botScopes,
  installationStore: {
    storeInstallation: async (installation: Installation) => {
      storeInstallation(installation);
    },
    fetchInstallation: async (query: InstallationQuery<boolean>) =>
      fetchInstallation(query),
    deleteInstallation: async (query: InstallationQuery<boolean>) => {
      deleteInstallation(query);
    },
  },
  installerOptions: {
    directInstall: true,
  },
});

app.command("/anchor-me", anchorCommand);
app.view("configure_anchor", configureAnchorView);
app.event("message", messageEvent);

async function main(): Promise<void> {
  await app.start(config.port);
  console.log(`Anchor Me is running on port ${config.port}`);
}

main().catch((error) => {
  console.error("Failed to start Anchor Me", error);
  process.exit(1);
});
