import { App, HTTPReceiver } from "@slack/bolt";
import type { Installation, InstallationQuery } from "@slack/bolt";
import { BOT_SCOPES, USER_SCOPES, config } from "./config.ts";
import { anchorMeCommand } from "./commands/anchorMe.ts";
import { configureAnchorView } from "./views/configureAnchor.ts";
import { messageEvent } from "./events/message.ts";
import { deleteInstallation, fetchInstallation, storeInstallation } from "./store.ts";

const SUCCESS_PAGE = `<!doctype html>
<html>
  <body style="font-family: system-ui, sans-serif; text-align: center; padding: 4rem;">
    <h2>Anchor Me is authorised &#9875;</h2>
    <p>You can close this tab and head back to Slack.</p>
  </body>
</html>`;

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
        response.end(SUCCESS_PAGE);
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
