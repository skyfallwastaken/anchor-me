import { Database } from "bun:sqlite";
import type { Installation, InstallationQuery } from "@slack/bolt";
import { config } from "./config.ts";

const db = new Database(config.databasePath, { create: true });
db.exec("PRAGMA journal_mode = WAL;");

db.exec(`
  CREATE TABLE IF NOT EXISTS installations (
    id TEXT PRIMARY KEY,
    data TEXT NOT NULL
  );
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS user_tokens (
    user_id TEXT PRIMARY KEY,
    token TEXT NOT NULL,
    scopes TEXT NOT NULL
  );
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS anchors (
    channel_id TEXT PRIMARY KEY,
    message TEXT NOT NULL,
    enabled INTEGER NOT NULL DEFAULT 1,
    unfurl INTEGER NOT NULL DEFAULT 0,
    message_ts TEXT,
    user_id TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
`);

function installationKey(query: {
  enterpriseId?: string;
  teamId?: string;
  isEnterpriseInstall?: boolean;
}): string {
  if (query.isEnterpriseInstall && query.enterpriseId) {
    return `e:${query.enterpriseId}`;
  }
  return `t:${query.teamId}`;
}

export function storeInstallation(installation: Installation): void {
  db.query("INSERT OR REPLACE INTO installations (id, data) VALUES (?, ?)").run(
    installationKey({
      enterpriseId: installation.enterprise?.id,
      teamId: installation.team?.id,
      isEnterpriseInstall: installation.isEnterpriseInstall,
    }),
    JSON.stringify(installation),
  );

  const user = installation.user;
  if (user?.token && user.id) {
    db.query(
      "INSERT OR REPLACE INTO user_tokens (user_id, token, scopes) VALUES (?, ?, ?)",
    ).run(user.id, user.token, JSON.stringify(user.scopes ?? []));
  }
}

export function fetchInstallation(query: InstallationQuery<boolean>): Installation {
  const row = db
    .query<{ data: string }, [string]>("SELECT data FROM installations WHERE id = ?")
    .get(installationKey(query));
  if (!row) {
    throw new Error("No installation found");
  }
  return JSON.parse(row.data) as Installation;
}

export function deleteInstallation(query: InstallationQuery<boolean>): void {
  db.query("DELETE FROM installations WHERE id = ?").run(installationKey(query));
}

export type UserToken = {
  token: string;
  scopes: string[];
};

export function getUserToken(userId: string): UserToken | null {
  const row = db
    .query<{ token: string; scopes: string }, [string]>(
      "SELECT token, scopes FROM user_tokens WHERE user_id = ?",
    )
    .get(userId);
  if (!row) {
    return null;
  }
  return { token: row.token, scopes: JSON.parse(row.scopes) as string[] };
}

export type Anchor = {
  channelId: string;
  message: string;
  enabled: boolean;
  unfurl: boolean;
  messageTs: string | null;
  userId: string;
};

type AnchorRow = {
  channel_id: string;
  message: string;
  enabled: number;
  unfurl: number;
  message_ts: string | null;
  user_id: string;
};

export function getAnchor(channelId: string): Anchor | null {
  const row = db
    .query<AnchorRow, [string]>("SELECT * FROM anchors WHERE channel_id = ?")
    .get(channelId);
  if (!row) {
    return null;
  }
  return {
    channelId: row.channel_id,
    message: row.message,
    enabled: row.enabled === 1,
    unfurl: row.unfurl === 1,
    messageTs: row.message_ts,
    userId: row.user_id,
  };
}

export function upsertAnchor(anchor: {
  channelId: string;
  message: string;
  unfurl: boolean;
  messageTs: string;
  userId: string;
}): void {
  const now = new Date().toISOString();
  db.query(
    `INSERT INTO anchors (channel_id, message, enabled, unfurl, message_ts, user_id, created_at, updated_at)
     VALUES ($channel, $message, 1, $unfurl, $ts, $user, $now, $now)
     ON CONFLICT(channel_id) DO UPDATE SET
       message = $message,
       enabled = 1,
       unfurl = $unfurl,
       message_ts = $ts,
       user_id = $user,
       updated_at = $now`,
  ).run({
    $channel: anchor.channelId,
    $message: anchor.message,
    $unfurl: anchor.unfurl ? 1 : 0,
    $ts: anchor.messageTs,
    $user: anchor.userId,
    $now: now,
  });
}

export function deleteAnchor(channelId: string): void {
  db.query("DELETE FROM anchors WHERE channel_id = ?").run(channelId);
}

export function setAnchorEnabled(channelId: string, enabled: boolean): void {
  db.query("UPDATE anchors SET enabled = ?, updated_at = ? WHERE channel_id = ?").run(
    enabled ? 1 : 0,
    new Date().toISOString(),
    channelId,
  );
}

export function setAnchorMessageTs(channelId: string, messageTs: string): void {
  db.query("UPDATE anchors SET message_ts = ?, updated_at = ? WHERE channel_id = ?").run(
    messageTs,
    new Date().toISOString(),
    channelId,
  );
}
