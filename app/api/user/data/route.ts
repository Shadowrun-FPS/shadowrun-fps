import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import {
  SECURITY_CONFIG,
  ADMIN_ROLE_IDS,
  MODERATOR_ROLE_IDS,
  canManageContent,
} from "@/lib/security-config";
import { withErrorHandling } from "@/lib/error-handling";
import { safeLog, sanitizeString } from "@/lib/security";
import { withApiSecurity } from "@/lib/api-wrapper";
import clientPromise from "@/lib/mongodb";
import { getLeaderboard } from "@/lib/leaderboard";
import { rankedPlayerMatch, rankedProfileHref } from "@/lib/player-slug";
import type { RankedLadderId } from "@/types";
import { sanitizeRivalsPreference } from "@/lib/rivals/preferences";

export const dynamic = "force-dynamic";

// Developer ID for special permissions
const DEVELOPER_ID = SECURITY_CONFIG.DEVELOPER_ID;

// Admin role IDs
const ADMIN_ROLES = ADMIN_ROLE_IDS;

// Moderator role IDs (includes admin roles)
const MOD_ROLES = MODERATOR_ROLE_IDS;

interface UserData {
  permissions: {
    isAdmin: boolean;
    isModerator: boolean;
    canCreateTournament: boolean;
    canManageContent: boolean;
    isDeveloper: boolean;
  };
  roles: string[];
  guildNickname: string | null;
  roleDisplay: Array<{
    roleId: string;
    roleName: string;
    color: string;
  }>;
  player: {
    discordId: string;
    discordUsername: string;
    discordNickname?: string;
    discordProfilePicture?: string;
  } | null;
  rivalsPreference: ReturnType<typeof sanitizeRivalsPreference>;
  /** Ranked stats page when this account matches one player who has played. */
  playerHref: string | null;
  /** Ranked player this account matches, for deep links such as My Rivals. */
  rankedPlayer: { id: string; ladder: RankedLadderId } | null;
}

async function getUserDataHandler(req: NextRequest) {
  const session = await getServerSession(authOptions);

  if (!session?.user) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401 }
    );
  }

  const userId = sanitizeString(session.user.id, 50);
  const isDeveloper = session.user.id === DEVELOPER_ID;

  const [discordRolesResult, playerResult] = await Promise.allSettled([
    // Fetch Discord roles and guild nickname
    (async () => {
      if (isDeveloper) {
        return { roles: [], guildNickname: null };
      }

      const botToken = process.env.DISCORD_BOT_TOKEN;
      const guildId = process.env.DISCORD_GUILD_ID;

      if (!botToken || !guildId) {
        return { roles: [], guildNickname: null };
      }

      try {
        const sanitizedGuildId = sanitizeString(guildId, 50);
        const discordResponse = await fetch(
          `https://discord.com/api/v10/guilds/${sanitizedGuildId}/members/${userId}`,
          {
            headers: {
              Authorization: `Bot ${botToken}`,
              "Content-Type": "application/json",
            },
          }
        );

        if (!discordResponse.ok) {
          return { roles: [], guildNickname: null };
        }

        const memberData = await discordResponse.json();
        const roles = Array.isArray(memberData.roles) ? memberData.roles : [];
        const guildNickname = memberData.nick
          ? sanitizeString(memberData.nick, 100)
          : null;

        return { roles, guildNickname };
      } catch (error) {
        safeLog.error("Discord API fetch error:", error);
        return { roles: [], guildNickname: null };
      }
    })(),
    // Fetch player data
    (async () => {
      try {
        const client = await clientPromise;
        const db = client.db("ShadowrunWeb");
        const player = await db
          .collection("Players")
          .findOne({ discordId: userId });

        if (!player) {
          return null;
        }

        return {
          discordId: player.discordId,
          discordUsername: player.discordUsername || null,
          discordNickname: player.discordNickname || null,
          discordProfilePicture: player.discordProfilePicture || null,
          rivalsPreference: player.rivalsPreference ?? null,
        };
      } catch (error) {
        safeLog.error("Error fetching player:", error);
        return null;
      }
    })(),
  ]);

  // Extract results
  const discordData =
    discordRolesResult.status === "fulfilled"
      ? discordRolesResult.value
      : { roles: [], guildNickname: null };
  const playerRecord =
    playerResult.status === "fulfilled" ? playerResult.value : null;
  const rivalsPreference = sanitizeRivalsPreference(playerRecord?.rivalsPreference);
  const player = playerRecord
    ? {
        discordId: playerRecord.discordId,
        discordUsername: playerRecord.discordUsername,
        discordNickname: playerRecord.discordNickname,
        discordProfilePicture: playerRecord.discordProfilePicture,
      }
    : null;

  // Calculate permissions
  const userRoles = discordData.roles || [];
  const isAdmin =
    isDeveloper || userRoles.some((role: string) => ADMIN_ROLES.includes(role));
  const isModerator =
    isDeveloper || userRoles.some((role: string) => MOD_ROLES.includes(role));

  // Build role display (simplified - you may want to fetch role details)
  const roleDisplay = userRoles.map((roleId: string) => ({
    roleId,
    roleName: roleId, // You may want to fetch actual role names
    color: "#5865F2", // Default Discord color
  }));

  let playerHref: string | null = null;
  let rankedPlayer: UserData["rankedPlayer"] = null;
  try {
    const leaderboard = await getLeaderboard();
    if (leaderboard) {
      const names = [
        discordData.guildNickname,
        session.user.nickname,
        player?.discordNickname,
        session.user.name,
        player?.discordUsername,
      ];
      playerHref = rankedProfileHref(leaderboard, names);
      rankedPlayer = rankedPlayerMatch(leaderboard, names);
    }
  } catch (error) {
    safeLog.error("Failed to match a ranked profile:", error);
  }

  const userData: UserData = {
    permissions: {
      isAdmin,
      isModerator,
      canCreateTournament: isAdmin || isModerator,
      // Same rule the post routes enforce, so buttons only show to people who can use them.
      canManageContent: canManageContent({ id: session.user.id, roles: userRoles }),
      isDeveloper,
    },
    roles: userRoles,
    guildNickname: discordData.guildNickname,
    roleDisplay,
    player,
    rivalsPreference,
    playerHref,
    rankedPlayer,
  };

  const response = NextResponse.json(userData);
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const GET = withApiSecurity(getUserDataHandler, {
  rateLimiter: "api",
  requireAuth: true,
});

