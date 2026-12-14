import { JSXSlack, Modal, Section, Divider, CheckboxGroup, Checkbox } from "jsx-slack";
import type { RichTextBlock } from "./anchor.ts";

type ExistingAnchor = {
  message: string;
  enabled: boolean;
  unfurl: boolean;
};

const MESSAGE_BLOCK_ID = "anchor_input";
const UNFURL_BLOCK_ID = "unfurl_input";

function richTextInputBlock(existing: ExistingAnchor | null): Record<string, unknown> {
  const element: Record<string, unknown> = {
    type: "rich_text_input",
    action_id: MESSAGE_BLOCK_ID,
    placeholder: {
      type: "plain_text",
      text: "deep at the bottom of the ocean lies....",
    },
  };

  if (existing) {
    const parsed = JSON.parse(existing.message) as RichTextBlock;
    element.initial_value = { type: "rich_text", elements: parsed.elements };
  }

  return {
    type: "input",
    block_id: MESSAGE_BLOCK_ID,
    label: { type: "plain_text", text: "Anchored message content" },
    element,
  };
}

export function buildAnchorModal(
  channelId: string,
  existing: ExistingAnchor | null,
): Record<string, unknown> {
  const status = existing
    ? `:anchor: Anchor is ${existing.enabled ? "enabled" : "disabled"} for this channel!`
    : ":anchor: Anchor is not yet configured for this channel.";

  const view = JSXSlack(
    <Modal
      title="Anchor Configuration"
      close="Cancel"
      submit={existing ? "Edit" : "Create"}
      callbackId="configure_anchor"
      privateMetadata={`${channelId}|${existing ? "edit" : "create"}`}
    >
      <Section>
        <i>You are editing the Anchor configuration for</i> <a href={`#${channelId}`} />
        <i>.</i>
      </Section>
      <Divider />
      <Section>{status}</Section>
      <CheckboxGroup
        actionId={UNFURL_BLOCK_ID}
        blockId={UNFURL_BLOCK_ID}
        label="Link previews"
        required={false}
        values={existing?.unfurl ? ["unfurl"] : undefined}
      >
        <Checkbox
          value="unfurl"
          description="Show rich previews for links and media in the anchored message."
        >
          Expand link previews
        </Checkbox>
      </CheckboxGroup>
    </Modal>,
  ) as { blocks: Record<string, unknown>[] } & Record<string, unknown>;

  const unfurlIndex = view.blocks.findIndex(
    (block) => block.block_id === UNFURL_BLOCK_ID,
  );
  view.blocks.splice(unfurlIndex, 0, richTextInputBlock(existing));

  return view;
}
