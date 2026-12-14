import { App, HTTPReceiver } from "@slack/bolt";
import type { Installation, InstallationQuery } from "@slack/bolt";
import { BOT_SCOPES, USER_SCOPES, config } from "./config.ts";
import { anchorMeCommand } from "./commands/anchorMe.ts";
import { configureAnchorView } from "./views/configureAnchor.ts";
import { messageEvent } from "./events/message.ts";
import { renderFailure, renderSuccess } from "./pages.ts";
import { deleteInstallation, fetchInstallation, storeInstallation } from "./store.ts";

const receiver = new HTTPReceiver({
  signingSecret: config.slack.signingSecret,
  clientId: config.slack.clientId,
  clientSecret: config.slack.clientSecret,
  stateSecret: config.slack.stateSecret,
  scopes: BOT_SCOPES,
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
    userScopes: USER_SCOPES,
    callbackOptions: {
      success: (_installation, _options, _request, response) => {
        response.writeHead(200, { "Content-Type": "text/html" });
        response.end(renderSuccess());
      },
      failure: (_error, _options, _request, response) => {
        response.writeHead(500, { "Content-Type": "text/html" });
        response.end(renderFailure());
      },
    },
  },
});

const app = new App({ receiver });

app.command("/anchor-me", anchorMeCommand);
app.view("configure_anchor", configureAnchorView);
app.event("message", messageEvent);

await app.start(config.port);
console.log(`Anchor Me is running on port ${config.port}`);
