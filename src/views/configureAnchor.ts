import type { AllMiddlewareArgs, SlackViewMiddlewareArgs } from "@slack/bolt";
import type { RichTextBlock } from "../anchor.ts";
import { postAnchor } from "../anchor.ts";
import { getAnchor, upsertAnchor } from "../store.ts";

export async function configureAnchorView({
  ack,
  body,
  view,
  client,
}: SlackViewMiddlewareArgs & AllMiddlewareArgs): Promise<void> {
  await ack();

  const userId = body.user.id;
  const [channel] = (view.private_metadata || "").split("|");
  if (!channel) {
    return;
  }

  const values = view.state.values as Record<string, Record<string, any>>;
  const richTextValue = values.anchor_input?.anchor_input
    ?.rich_text_value as RichTextBlock | undefined;
  if (!richTextValue) {
    return;
  }

  const selectedUnfurl =
    values.unfurl_input?.unfurl_input?.selected_options ?? [];
  const unfurl = selectedUnfurl.length > 0;

  const existing = getAnchor(channel);
  if (existing?.messageTs) {
    try {
      await client.chat.delete({ channel, ts: existing.messageTs });
    } catch {
      void 0;
    }
  }

  const ts = await postAnchor(client, channel, richTextValue, unfurl);

  upsertAnchor({
    channelId: channel,
    message: JSON.stringify(richTextValue),
    unfurl,
    messageTs: ts,
    userId,
  });
}
