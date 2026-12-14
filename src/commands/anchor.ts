import type { AllMiddlewareArgs, SlackCommandMiddlewareArgs } from "@slack/bolt";
import { buildAnchorModal } from "../anchor.ts";
import { isChannelManager } from "../permissions.ts";
import { getAnchor, setAnchorEnabled } from "../store.ts";

export async function anchorCommand({
  ack,
  command,
  client,
  respond,
}: SlackCommandMiddlewareArgs & AllMiddlewareArgs): Promise<void> {
  await ack();

  const channel = command.channel_id;
  const performer = command.user_id;

  const allowed = await isChannelManager(client, performer, channel);
  if (!allowed) {
    await respond(
      "looks like you're not a channel manager! only channel managers can configure Anchor.",
    );
    return;
  }

  try {
    await client.conversations.join({ channel });
  } catch (error) {
    const code = (error as { data?: { error?: string } }).data?.error;
    if (code === "channel_not_found") {
      await respond("please add me to the channel first!");
      return;
    }
    if (code === "method_not_supported_for_channel_type") {
      await respond(
        "oops! anchor doesn't support direct messages or multi-person direct messages.",
      );
      return;
    }
    if (code === "is_archived") {
      await respond("this channel is archived, so i can't anchor anything here.");
      return;
    }
  }

  const existing = getAnchor(channel);
  const action = command.text.trim().toLowerCase();

  if (existing && (action === "enable" || action === "disable")) {
    setAnchorEnabled(channel, action === "enable");
    await respond(
      action === "enable"
        ? "yay! i've enabled anchor for this channel :D"
        : "hey! i've disabled anchor for this channel :)",
    );
    return;
  }

  await client.views.open({
    trigger_id: command.trigger_id,
    view: buildAnchorModal(channel, existing) as never,
  });
}
