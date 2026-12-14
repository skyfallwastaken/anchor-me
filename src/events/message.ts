import type { AllMiddlewareArgs, SlackEventMiddlewareArgs } from "@slack/bolt";
import type { RichTextBlock } from "../anchor.ts";
import {
  ANCHOR_METADATA_EVENT,
  REANCHOR_SUBTYPES,
  postAnchor,
} from "../anchor.ts";
import { config } from "../config.ts";
import { getAnchor, setAnchorEnabled, setAnchorMessageTs } from "../store.ts";

export async function messageEvent({
  event,
  client,
}: SlackEventMiddlewareArgs<"message"> & AllMiddlewareArgs): Promise<void> {
  const message = event as {
    channel: string;
    subtype?: string;
    ts: string;
    user?: string;
    thread_ts?: string;
    metadata?: { event_type?: string };
  };

  if (!REANCHOR_SUBTYPES.includes(message.subtype)) {
    return;
  }

  const anchor = getAnchor(message.channel);
  if (!anchor || !anchor.enabled || !anchor.messageTs) {
    return;
  }

  const threadTs = message.thread_ts;

  if (threadTs && threadTs === anchor.messageTs) {
    if (config.slack.userToken && message.user) {
      try {
        await client.chat.delete({
          channel: message.channel,
          ts: message.ts,
          token: config.slack.userToken,
        });
      } catch {
        void 0;
      }
    }
    if (message.user) {
      await client.chat.postEphemeral({
        channel: message.channel,
        user: message.user,
        thread_ts: anchor.messageTs,
        text: "Hey! Please don't reply directly to the anchor message. Instead, start a new thread.",
      });
    }
    return;
  }

  if (threadTs && message.subtype !== "thread_broadcast") {
    return;
  }

  if (message.metadata?.event_type === ANCHOR_METADATA_EVENT) {
    return;
  }

  try {
    await client.chat.delete({
      channel: message.channel,
      ts: anchor.messageTs,
    });
  } catch {
    void 0;
  }

  const messageBlock = JSON.parse(anchor.message) as RichTextBlock;

  try {
    const ts = await postAnchor(
      client,
      message.channel,
      messageBlock,
      anchor.unfurl,
    );
    setAnchorMessageTs(message.channel, ts);
  } catch (error) {
    const code = (error as { data?: { error?: string } }).data?.error;
    if (
      code &&
      ["invalid_auth", "not_authed", "token_revoked", "account_inactive"].includes(
        code,
      )
    ) {
      setAnchorEnabled(message.channel, false);
    }
  }
}
