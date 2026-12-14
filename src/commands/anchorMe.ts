import type { AllMiddlewareArgs, SlackCommandMiddlewareArgs } from "@slack/bolt";
import { config } from "../config.ts";
import { isChannelManager } from "../permissions.ts";
import { buildAnchorModal } from "../slack/anchorModal.tsx";
import { deleteAnchor, getAnchor, getUserToken, setAnchorEnabled } from "../store.ts";

export async function anchorMeCommand({
  ack,
  command,
  client,
  respond,
}: SlackCommandMiddlewareArgs & AllMiddlewareArgs): Promise<void> {
  await ack();

  const channel = command.channel_id;
  const performer = command.user_id;

  if (!(await isChannelManager(client, performer, channel))) {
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

  if (action === "remove") {
    if (!existing) {
      await respond("there's no anchor configured in this channel.");
      return;
    }
    const owner = getUserToken(existing.userId);
    if (existing.messageTs && owner) {
      try {
        await client.chat.delete({
          channel,
          ts: existing.messageTs,
          token: owner.token,
        });
      } catch {
        void 0;
      }
    }
    deleteAnchor(channel);
    await respond("done! i've removed the anchor from this channel.");
    return;
  }

  if (existing && (action === "enable" || action === "disable")) {
    setAnchorEnabled(channel, action === "enable");
    await respond(
      action === "enable"
        ? "yay! i've enabled anchor for this channel :D"
        : "hey! i've disabled anchor for this channel :)",
    );
    return;
  }

  const userToken = getUserToken(performer);
  if (!userToken || !userToken.scopes.includes("chat:write")) {
    await respond(
      `to configure Anchor i need to post as you, so please authorise me here: ${config.installUrl}`,
    );
    return;
  }

  await client.views.open({
    trigger_id: command.trigger_id,
    view: buildAnchorModal(channel, existing) as never,
  });
}
