import type { WebClient } from "@slack/web-api";

export const ANCHOR_METADATA_EVENT = "anchor_me";

export const REANCHOR_SUBTYPES: (string | undefined)[] = [
  "bot_message",
  "file_share",
  "me_message",
  "thread_broadcast",
  undefined,
  "channel_convert_to_private",
  "channel_convert_to_public",
  "channel_join",
  "channel_leave",
  "channel_name",
  "channel_purpose",
  "channel_posting_permissions",
  "channel_topic",
  "channel_unarchive",
  "group_join",
  "group_leave",
  "group_name",
  "group_purpose",
  "group_topic",
  "group_unarchive",
];

export type RichTextBlock = {
  type: "rich_text";
  elements: unknown[];
};

export async function postAnchor(
  client: WebClient,
  options: {
    channelId: string;
    message: RichTextBlock;
    unfurl: boolean;
    userToken: string;
    canPinAsUser: boolean;
  },
): Promise<string> {
  const posted = await client.chat.postMessage({
    channel: options.channelId,
    blocks: [options.message] as never,
    unfurl_links: options.unfurl,
    unfurl_media: options.unfurl,
    token: options.userToken,
    metadata: {
      event_type: ANCHOR_METADATA_EVENT,
      event_payload: { channel: options.channelId },
    },
  });

  const ts = posted.ts as string;
  await client.pins.add({
    channel: options.channelId,
    timestamp: ts,
    ...(options.canPinAsUser ? { token: options.userToken } : {}),
  });
  return ts;
}
