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

function installationKey(
  enterpriseId: string | undefined,
  teamId: string | undefined,
  isEnterpriseInstall: boolean | undefined,
): string {
  if (isEnterpriseInstall && enterpriseId) {
    return `e:${enterpriseId}`;
  }
  return `t:${teamId}`;
}

export function storeInstallation(installation: Installation): void {
  const key = installationKey(
    installation.enterprise?.id,
    installation.team?.id,
    installation.isEnterpriseInstall,
  );
  db.query("INSERT OR REPLACE INTO installations (id, data) VALUES (?, ?)").run(
    key,
    JSON.stringify(installation),
  );
}

export function fetchInstallation(
  query: InstallationQuery<boolean>,
): Installation {
  const key = installationKey(
    query.enterpriseId,
    query.teamId,
    query.isEnterpriseInstall,
  );
  const row = db
    .query<{ data: string }, [string]>(
      "SELECT data FROM installations WHERE id = ?",
    )
    .get(key);
  if (!row) {
    throw new Error(`No installation found for ${key}`);
  }
  return JSON.parse(row.data) as Installation;
}

export function deleteInstallation(query: InstallationQuery<boolean>): void {
  const key = installationKey(
    query.enterpriseId,
    query.teamId,
    query.isEnterpriseInstall,
  );
  db.query("DELETE FROM installations WHERE id = ?").run(key);
}

export type AnchorConfig = {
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

function rowToConfig(row: AnchorRow): AnchorConfig {
  return {
    channelId: row.channel_id,
    message: row.message,
    enabled: row.enabled === 1,
    unfurl: row.unfurl === 1,
    messageTs: row.message_ts,
    userId: row.user_id,
  };
}

export function getAnchor(channelId: string): AnchorConfig | null {
  const row = db
    .query<AnchorRow, [string]>("SELECT * FROM anchors WHERE channel_id = ?")
    .get(channelId);
  return row ? rowToConfig(row) : null;
}

export function upsertAnchor(input: {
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
    $channel: input.channelId,
    $message: input.message,
    $unfurl: input.unfurl ? 1 : 0,
    $ts: input.messageTs,
    $user: input.userId,
    $now: now,
  });
}

export function setAnchorEnabled(channelId: string, enabled: boolean): void {
  db.query(
    "UPDATE anchors SET enabled = ?, updated_at = ? WHERE channel_id = ?",
  ).run(enabled ? 1 : 0, new Date().toISOString(), channelId);
}

export function setAnchorMessageTs(channelId: string, messageTs: string): void {
  db.query(
    "UPDATE anchors SET message_ts = ?, updated_at = ? WHERE channel_id = ?",
  ).run(messageTs, new Date().toISOString(), channelId);
}
