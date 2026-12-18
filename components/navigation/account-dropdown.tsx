"use client";

import React, { useEffect, useState, useRef } from "react";
import Link from "next/link";
import Spinner from "@/components/util/spinner";
import { signOut, useSession } from "next-auth/react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { Button } from "../ui/button";
import { LogOut, Swords, UserRound } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { UserPermissions, UserRoleInfo } from "@/lib/client-config";
import { rivalsOverviewHref } from "@/lib/rivals/links";
import type { RankedLadderId } from "@/types";
import { deduplicatedFetch } from "@/lib/request-deduplication";
import { safeLog } from "@/lib/security";

const MENU_ITEM = "min-h-[2.75rem] cursor-pointer gap-3 rounded-xl py-2.5 max-md:text-base";

interface UserData {
  permissions: UserPermissions;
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
  playerHref?: string | null;
  rankedPlayer?: { id: string; ladder: RankedLadderId } | null;
}

export default function AccountDropdown() {
  const { data: session, status } = useSession();
  const [userPermissions, setUserPermissions] =
    useState<UserPermissions | null>(null);
  const [userRoleDisplay, setUserRoleDisplay] = useState<UserRoleInfo[]>([]);
  const [guildNickname, setGuildNickname] = useState<string | null>(null);
  const [playerHref, setPlayerHref] = useState<string | null>(null);
  const [rankedPlayer, setRankedPlayer] = useState<UserData["rankedPlayer"]>(null);
  const [isLoading, setIsLoading] = useState(false);
  const fetchUserDataRef = useRef(false);
  const lastUserIdRef = useRef<string | null>(null);

  // Fetch user data when session is available - using unified endpoint
  useEffect(() => {
    // Prevent duplicate calls from React StrictMode
    const currentUserId = session?.user?.id ?? null;

    // If user ID changed, reset the ref
    if (lastUserIdRef.current !== currentUserId) {
      fetchUserDataRef.current = false;
      lastUserIdRef.current = currentUserId;
      setPlayerHref(null);
      setRankedPlayer(null);
    }

    if (fetchUserDataRef.current || !currentUserId) {
      return;
    }

    fetchUserDataRef.current = true;

    const fetchUserData = async () => {
      if (session?.user) {
        setIsLoading(true);
        try {
          // ✅ NEW: Single unified API call with deduplication
          const userData = await deduplicatedFetch<UserData>("/api/user/data", {
            ttl: 60000, // Cache for 1 minute
          });

          // Set all state from single response
          setUserPermissions(userData.permissions);
          // Map roleDisplay to match UserRoleInfo type (id/name instead of roleId/roleName)
          setUserRoleDisplay(
            userData.roleDisplay.map((role) => ({
              id: role.roleId,
              name: role.roleName,
              color: role.color,
            }))
          );
          setGuildNickname(
            userData.guildNickname ||
              session.user.nickname ||
              session.user.name ||
              null
          );
          setPlayerHref(userData.playerHref ?? null);
          setRankedPlayer(userData.rankedPlayer ?? null);
        } catch (error) {
          // If API fails, use fallback data from session
          const fallbackName =
            session.user.nickname || session.user.name || null;
          setGuildNickname(fallbackName);
          safeLog.error("Error fetching user data:", error);
        } finally {
          setIsLoading(false);
        }
      }
    };

    fetchUserData();
  }, [session?.user?.id, session?.user]); // Only refetch when user ID changes

  // A second tap would start a second page load and cut the first one off.
  const signingOut = useRef(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const handleSignOut = async () => {
    if (signingOut.current) return;
    signingOut.current = true;
    setIsSigningOut(true);
    try {
      await signOut({ callbackUrl: "/" });
    } catch (error) {
      safeLog.error("Sign out failed:", error);
      signingOut.current = false;
      setIsSigningOut(false);
    }
  };


  // Signed-in people keep the avatar. Everyone else gets no header control.
  if (status !== "authenticated") {
    return null;
  }

  if (isLoading) {
    return <Spinner size="sm" />;
  }

  // Display user account dropdown when authenticated
  return (
    <div className="flex gap-1.5 items-center">
      {/* Non-modal: a header menu should not lock page scroll or hide the scrollbar. */}
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            // A circle around the avatar alone, and a pill once the name shows beside it.
            className="group relative flex h-11 w-11 shrink-0 items-center gap-2.5 rounded-full border border-border/40 bg-muted/25 p-0 transition-colors hover:bg-muted/45 hover:border-border/60 xl:h-auto xl:w-auto xl:py-1 xl:pl-2 xl:pr-2.5"
          >
            <Avatar className="h-8 w-8 ring-2 ring-transparent transition-all group-hover:ring-primary/15">
              <AvatarImage src={session?.user?.image || ""} />
              <AvatarFallback className="bg-primary/10 font-semibold text-primary">
                {session?.user?.name?.charAt(0) || "U"}
              </AvatarFallback>
            </Avatar>
            <span className="hidden max-w-[7.5rem] truncate text-sm font-medium text-foreground xl:inline">
              {guildNickname || session?.user?.nickname}
            </span>
          </Button>
        </DropdownMenuTrigger>

        <DropdownMenuContent
          align="end"
          className="w-[min(17rem,calc(100vw-1.5rem))] p-1.5"
          sideOffset={8}
        >
          {/* The header button shows no name on narrower screens, so the menu does. */}
          <DropdownMenuLabel className="mb-1 rounded-xl border border-border/40 bg-muted/25 px-3 py-2.5 font-normal">
            <div className="flex items-center gap-3">
              <Avatar className="h-9 w-9">
                <AvatarImage src={session?.user?.image || ""} alt="" />
                <AvatarFallback className="bg-primary/10 font-semibold text-primary">
                  {session?.user?.name?.charAt(0) || "U"}
                </AvatarFallback>
              </Avatar>
              <p className="min-w-0 truncate text-sm font-semibold">
                {guildNickname || session?.user?.nickname || session?.user?.name}
              </p>
            </div>
            {userRoleDisplay.length > 0 ? (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {userRoleDisplay.map((role) => (
                  <Badge
                    key={role.id}
                    className={`text-white ${role.color} px-2 py-0.5 text-xs font-semibold`}
                  >
                    {role.name}
                  </Badge>
                ))}
              </div>
            ) : null}
          </DropdownMenuLabel>
          <DropdownMenuSeparator className="my-1 bg-border/60" />

          {playerHref ? (
            <DropdownMenuItem asChild className={MENU_ITEM}>
              <Link href={playerHref}>
                <UserRound className="h-4 w-4 shrink-0 opacity-90" aria-hidden />
                My Profile
              </Link>
            </DropdownMenuItem>
          ) : null}
          <DropdownMenuItem asChild className={MENU_ITEM}>
            <Link href={rivalsOverviewHref(rankedPlayer?.id, rankedPlayer?.ladder)}>
              <Swords className="h-4 w-4 shrink-0 opacity-90" aria-hidden />
              My Rivals
            </Link>
          </DropdownMenuItem>
          <DropdownMenuSeparator className="my-1 bg-border/60" />
          <DropdownMenuItem
            className={cn(
              MENU_ITEM,
              // A solid fill, so it is unmistakable which row ends the session.
              "text-red-400 focus:bg-red-600 focus:text-white",
              "[&_svg]:transition-transform [&_svg]:duration-200 motion-safe:[&:focus_svg]:translate-x-0.5 motion-reduce:[&_svg]:transition-none",
            )}
            disabled={isSigningOut}
            onSelect={(event) => {
              event.preventDefault();
              handleSignOut();
            }}
          >
            <LogOut className="h-4 w-4 shrink-0 opacity-90" aria-hidden />
            {isSigningOut ? "Signing out…" : "Sign out"}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
