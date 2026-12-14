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

export function buildAnchorModal(
  channelId: string,
  existing: { message: string; enabled: boolean; unfurl: boolean } | null,
): Record<string, unknown> {
  const statusText = existing
    ? `:anchor: Anchor is ${existing.enabled ? "enabled" : "disabled"} for this channel!`
    : ":anchor: Anchor is not yet configured for this channel.";

  const blocks: Record<string, unknown>[] = [
    {
      type: "section",
      text: {
        type: "mrkdwn",
        text: `_You are editing the Anchor configuration for <#${channelId}>._`,
      },
    },
    { type: "divider" },
    {
      type: "section",
      text: { type: "mrkdwn", text: statusText },
    },
    {
      type: "input",
      block_id: "anchor_input",
      label: { type: "plain_text", text: "Anchored message content" },
      element: {
        type: "rich_text_input",
        action_id: "anchor_input",
        placeholder: {
          type: "plain_text",
          text: "deep at the bottom of the ocean lies....",
        },
      },
    },
    {
      type: "input",
      block_id: "unfurl_input",
      optional: true,
      label: { type: "plain_text", text: "Link previews" },
      element: {
        type: "checkboxes",
        action_id: "unfurl_input",
        options: [
          {
            text: { type: "plain_text", text: "Expand link previews" },
            description: {
              type: "plain_text",
              text: "Show rich previews for links and media in the anchored message.",
            },
            value: "unfurl",
          },
        ],
      },
    },
  ];

  if (existing) {
    const parsed = JSON.parse(existing.message) as RichTextBlock;
    const anchorBlock = blocks[3] as {
      element: Record<string, unknown>;
    };
    anchorBlock.element.initial_value = {
      type: "rich_text",
      elements: parsed.elements,
    };

    if (existing.unfurl) {
      const unfurlBlock = blocks[4] as {
        element: { options: unknown[]; initial_options?: unknown[] };
      };
      unfurlBlock.element.initial_options = [unfurlBlock.element.options[0]];
    }
  }

  return {
    type: "modal",
    callback_id: "configure_anchor",
    private_metadata: `${channelId}|${existing ? "edit" : "create"}`,
    title: { type: "plain_text", text: "Anchor Configuration" },
    submit: { type: "plain_text", text: existing ? "Edit" : "Create" },
    close: { type: "plain_text", text: "Cancel" },
    blocks,
  };
}

export async function postAnchor(
  client: WebClient,
  channelId: string,
  messageBlock: RichTextBlock,
  unfurl: boolean,
): Promise<string> {
  const res = await client.chat.postMessage({
    channel: channelId,
    blocks: [messageBlock] as never,
    text: "Anchored message",
    unfurl_links: unfurl,
    unfurl_media: unfurl,
    metadata: {
      event_type: ANCHOR_METADATA_EVENT,
      event_payload: { channel: channelId },
    },
  });
  const ts = res.ts as string;
  try {
    await client.pins.add({ channel: channelId, timestamp: ts });
  } catch {
    void 0;
  }
  return ts;
}
