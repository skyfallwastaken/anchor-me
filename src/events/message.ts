import type { AllMiddlewareArgs, SlackEventMiddlewareArgs } from "@slack/bolt";
import type { RichTextBlock } from "../slack/anchor.ts";
import { ANCHOR_METADATA_EVENT, REANCHOR_SUBTYPES, postAnchor } from "../slack/anchor.ts";
import { getAnchor, getUserToken, setAnchorEnabled, setAnchorMessageTs } from "../store.ts";

const AUTH_ERRORS = ["invalid_auth", "not_authed", "token_revoked", "account_inactive"];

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

  if (message.thread_ts === anchor.messageTs) {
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

  if (message.thread_ts && message.subtype !== "thread_broadcast") {
    return;
  }

  if (message.metadata?.event_type === ANCHOR_METADATA_EVENT) {
    return;
  }

  const owner = getUserToken(anchor.userId);
  if (!owner) {
    return;
  }

  try {
    await client.chat.delete({
      channel: message.channel,
      ts: anchor.messageTs,
      token: owner.token,
    });
  } catch {
    void 0;
  }

  try {
    const messageTs = await postAnchor(client, {
      channelId: message.channel,
      message: JSON.parse(anchor.message) as RichTextBlock,
      unfurl: anchor.unfurl,
      userToken: owner.token,
      canPinAsUser: owner.scopes.includes("pins:write"),
    });
    setAnchorMessageTs(message.channel, messageTs);
  } catch (error) {
    const code = (error as { data?: { error?: string } }).data?.error;
    if (code && AUTH_ERRORS.includes(code)) {
      setAnchorEnabled(message.channel, false);
      await client.chat.postMessage({
        channel: anchor.userId,
        text: `hey! i had to disable Anchor in <#${message.channel}> because i got this error - \`${code}\`. re-run \`/anchor-me\` to set it back up.`,
      });
    }
  }
}
