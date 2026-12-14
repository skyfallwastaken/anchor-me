import type { WebClient } from "@slack/web-api";
import { config } from "./config.ts";

const CHANNEL_MANAGER_ROLE = "Rl0A";

async function isAdmin(client: WebClient, userId: string): Promise<boolean> {
  try {
    const res = await client.users.info({ user: userId });
    const user = res.user as
      | { is_admin?: boolean; is_owner?: boolean; is_primary_owner?: boolean }
      | undefined;
    return Boolean(user?.is_admin || user?.is_owner || user?.is_primary_owner);
  } catch {
    return false;
  }
}

async function getChannelManagers(channelId: string): Promise<string[] | null> {
  if (!config.slack.xoxcToken || !config.slack.xoxdToken) {
    return null;
  }
  const body = new URLSearchParams({
    token: config.slack.xoxcToken,
    entity_id: channelId,
    role_id: CHANNEL_MANAGER_ROLE,
  });
  const res = await fetch(
    "https://slack.com/api/admin.roles.entity.listAssignments?_x_gantry=false",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Cookie: `d=${config.slack.xoxdToken}`,
      },
      body,
    },
  );
  const data = (await res.json()) as {
    ok: boolean;
    role_assignments?: { role_id: string; users?: string[] }[];
  };
  if (!data.ok || !data.role_assignments) {
    return [];
  }
  const assignment = data.role_assignments.find(
    (a) => a.role_id === CHANNEL_MANAGER_ROLE,
  );
  return assignment?.users ?? [];
}

async function isChannelCreator(
  client: WebClient,
  userId: string,
  channelId: string,
): Promise<boolean> {
  try {
    const res = await client.conversations.info({ channel: channelId });
    const creator = (res.channel as { creator?: string } | undefined)?.creator;
    return creator === userId;
  } catch {
    return false;
  }
}

export async function isChannelManager(
  client: WebClient,
  userId: string,
  channelId: string,
): Promise<boolean> {
  if (await isAdmin(client, userId)) {
    return true;
  }
  const managers = await getChannelManagers(channelId);
  if (managers && managers.length > 0) {
    return managers.includes(userId);
  }
  return isChannelCreator(client, userId, channelId);
}
