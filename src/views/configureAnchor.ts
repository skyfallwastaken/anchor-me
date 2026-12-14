import type { AllMiddlewareArgs, SlackViewMiddlewareArgs } from "@slack/bolt";
import type { RichTextBlock } from "../slack/anchor.ts";
import { postAnchor } from "../slack/anchor.ts";
import { getAnchor, getUserToken, upsertAnchor } from "../store.ts";

type RichTextState = { rich_text_value?: RichTextBlock };
type CheckboxState = { selected_options?: { value: string }[] };

export async function configureAnchorView({
  ack,
  body,
  view,
  client,
}: SlackViewMiddlewareArgs & AllMiddlewareArgs): Promise<void> {
  await ack();

  const performer = body.user.id;
  const channel = view.private_metadata.split("|")[0];
  if (!channel) {
    return;
  }

  const values = view.state.values;
  const message = (values.anchor_input?.anchor_input as RichTextState | undefined)
    ?.rich_text_value;
  if (!message) {
    return;
  }

  const selected = (values.unfurl_input?.unfurl_input as CheckboxState | undefined)
    ?.selected_options;
  const unfurl = (selected?.length ?? 0) > 0;

  const userToken = getUserToken(performer);
  if (!userToken) {
    await client.chat.postMessage({
      channel: performer,
      text: "it looks like you need to authorise Anchor again. please re-run `/anchor-me` to start.",
    });
    return;
  }

  const existing = getAnchor(channel);
  if (existing?.messageTs) {
    const ownerToken = getUserToken(existing.userId) ?? userToken;
    try {
      await client.chat.delete({
        channel,
        ts: existing.messageTs,
        token: ownerToken.token,
      });
    } catch {
      void 0;
    }
  }

  const messageTs = await postAnchor(client, {
    channelId: channel,
    message,
    unfurl,
    userToken: userToken.token,
    canPinAsUser: userToken.scopes.includes("pins:write"),
  });

  upsertAnchor({
    channelId: channel,
    message: JSON.stringify(message),
    unfurl,
    messageTs,
    userId: performer,
  });
}
