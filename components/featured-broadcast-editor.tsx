"use client";

import { useCallback, useEffect, useId, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { Loader2, Settings2, Twitch, Youtube } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SlidingTabs } from "@/components/ui/sliding-tabs";
import { useToast } from "@/components/ui/use-toast";
import {
  extractYouTubeVideoId,
  getTwitchEmbedUrl,
  getYouTubeEmbedUrl,
  parseHttpsUrl,
  parseTwitchChannel,
  type FeaturedVideoSettings,
  type FeaturedVideoType,
} from "@/lib/featured-video";
import { safeLog } from "@/lib/security";

const defaultSettings: FeaturedVideoSettings = {
  type: "none",
  youtubeUrl: "",
  twitchChannel: "",
  title: "",
  moreUrl: "",
  lastUpdated: null,
};

const SOURCE_OPTIONS = [
  { id: "none", label: "Off" },
  {
    id: "youtube",
    label: (
      <span className="inline-flex items-center gap-1.5">
        <Youtube className="h-4 w-4 text-red-500" aria-hidden />
        YouTube
      </span>
    ),
  },
  {
    id: "twitch",
    label: (
      <span className="inline-flex items-center gap-1.5">
        <Twitch className="h-4 w-4 text-purple-500" aria-hidden />
        Twitch
      </span>
    ),
  },
] as const satisfies readonly { id: FeaturedVideoType; label: React.ReactNode }[];

export function FeaturedBroadcastEditor({
  hiddenFromVisitors = false,
}: {
  /** The broadcast is off: show a note beside the button so editors know why the section is missing. */
  hiddenFromVisitors?: boolean;
}) {
  const idPrefix = useId();
  const router = useRouter();
  const { data: session, status } = useSession();
  const { toast } = useToast();
  const [canEdit, setCanEdit] = useState(false);
  const [gateLoading, setGateLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [loadingSettings, setLoadingSettings] = useState(false);
  const [saving, setSaving] = useState(false);
  const [settings, setSettings] =
    useState<FeaturedVideoSettings>(defaultSettings);
  const [previewChannel, setPreviewChannel] = useState("");

  // Checked as the admin types. The server checks again on save.
  const youtubeId =
    settings.type === "youtube" ? extractYouTubeVideoId(settings.youtubeUrl) : "";
  const twitchChannel =
    settings.type === "twitch" ? parseTwitchChannel(settings.twitchChannel) : "";
  const moreUrlText = (settings.moreUrl ?? "").trim();
  const moreUrlValid = !moreUrlText || parseHttpsUrl(moreUrlText) !== "";
  const sourceValid =
    settings.type === "none" ||
    (settings.type === "youtube" && youtubeId !== "") ||
    (settings.type === "twitch" && twitchChannel !== "");
  const canSave = sourceValid && moreUrlValid;

  // Wait for a pause in typing before loading a Twitch player, so a half-typed
  // channel name never opens somebody else's stream.
  useEffect(() => {
    const timer = window.setTimeout(() => setPreviewChannel(twitchChannel), 600);
    return () => window.clearTimeout(timer);
  }, [twitchChannel]);

  useEffect(() => {
    if (status !== "authenticated" || !session?.user?.id) {
      setCanEdit(false);
      return;
    }

    let cancelled = false;
    setGateLoading(true);
    (async () => {
      try {
        const { deduplicatedFetch } = await import(
          "@/lib/request-deduplication"
        );
        const userData = await deduplicatedFetch<{
          permissions: { canManageContent?: boolean };
        }>("/api/user/data", {
          ttl: 60000,
        });
        if (!cancelled) {
          setCanEdit(userData.permissions?.canManageContent === true);
        }
      } catch (e) {
        safeLog.error("FeaturedBroadcastEditor: permission fetch failed", e);
        if (!cancelled) setCanEdit(false);
      } finally {
        if (!cancelled) setGateLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [status, session?.user?.id]);

  const loadSettings = useCallback(async () => {
    setLoadingSettings(true);
    try {
      const { deduplicatedFetch } = await import(
        "@/lib/request-deduplication"
      );
      const data = await deduplicatedFetch<FeaturedVideoSettings>(
        "/api/featured-video",
        { ttl: 0 }
      );
      setSettings({
        ...defaultSettings,
        ...data,
      });
    } catch (e) {
      safeLog.error("FeaturedBroadcastEditor: load settings failed", e);
      toast({
        title: "Error",
        description: "Failed to load broadcast settings",
        variant: "destructive",
      });
    } finally {
      setLoadingSettings(false);
    }
  }, [toast]);

  useEffect(() => {
    if (!open || !canEdit) return;
    void loadSettings();
  }, [open, canEdit, loadSettings]);

  const handleSave = async () => {
    if (!canSave || saving) return;
    setSaving(true);
    try {
      const response = await fetch("/api/featured-video", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: settings.type,
          youtubeUrl: settings.youtubeUrl,
          twitchChannel: settings.twitchChannel,
          title: settings.title,
          moreUrl: settings.moreUrl ?? "",
        }),
      });

      if (response.ok) {
        toast({
          title: "Saved",
          description: "Broadcast settings updated",
        });
        setOpen(false);
        router.refresh();
      } else {
        const err = await response.json().catch(() => ({}));
        toast({
          title: "Error",
          description:
            typeof err.error === "string"
              ? err.error
              : "Failed to save settings",
          variant: "destructive",
        });
      }
    } catch (e) {
      safeLog.error("FeaturedBroadcastEditor: save failed", e);
      toast({
        title: "Error",
        description: "Failed to save settings",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  if (
    status === "unauthenticated" ||
    status === "loading" ||
    gateLoading ||
    !canEdit
  ) {
    return null;
  }

  const ytPreview = youtubeId ? getYouTubeEmbedUrl(settings.youtubeUrl) : "";
  const twitchPreview = previewChannel
    ? getTwitchEmbedUrl(
        previewChannel,
        typeof window !== "undefined" ? window.location.hostname : "localhost",
        { preview: true }
      )
    : "";
  const preview = settings.type === "youtube" ? ytPreview : twitchPreview;
  const lastSaved = settings.lastUpdated
    ? new Date(settings.lastUpdated).toLocaleDateString(undefined, {
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    : null;

  const editButton = (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className="shrink-0 gap-2 border-border/60 bg-background/40 backdrop-blur-sm"
      onClick={() => setOpen(true)}
    >
      <Settings2 className="h-4 w-4" aria-hidden />
      Edit broadcast
    </Button>
  );

  return (
    <>
      {hiddenFromVisitors ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border/60 bg-muted/10 px-4 py-4 text-center sm:flex-row sm:justify-between sm:text-left">
          <p className="text-sm text-muted-foreground">
            <span className="font-medium text-foreground">
              The broadcast is off.
            </span>{" "}
            Visitors do not see this section. Only editors see this note.
          </p>
          {editButton}
        </div>
      ) : (
        editButton
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="flex max-h-[min(92dvh,880px)] w-[min(100vw-1rem,52rem)] max-w-3xl flex-col gap-0 overflow-hidden overscroll-contain p-0 sm:w-full">
          <form
            className="flex min-h-0 flex-1 flex-col"
            onSubmit={(event) => {
              event.preventDefault();
              void handleSave();
            }}
          >
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-5 pb-4 sm:p-6">
              <DialogHeader className="space-y-2 text-left">
                <DialogTitle>Broadcast</DialogTitle>
                <DialogDescription>
                  The video on the home page. Turn it off to hide the whole
                  section from visitors.
                </DialogDescription>
              </DialogHeader>

              {loadingSettings ? (
                <div className="flex justify-center py-12">
                  <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                </div>
              ) : (
                <div className="mt-6 grid gap-6 md:grid-cols-2">
                  <div className="space-y-5">
                    <div className="space-y-2">
                      <Label>Source</Label>
                      <SlidingTabs
                        aria-label="Broadcast source"
                        options={SOURCE_OPTIONS}
                        value={settings.type}
                        onChange={(type) => setSettings({ ...settings, type })}
                      />
                    </div>

                    {settings.type === "youtube" && (
                      <div className="space-y-2">
                        <Label htmlFor={`${idPrefix}-yt-url`}>YouTube link</Label>
                        <Input
                          id={`${idPrefix}-yt-url`}
                          placeholder="https://www.youtube.com/watch?v=…"
                          value={settings.youtubeUrl}
                          aria-invalid={!!settings.youtubeUrl && !youtubeId}
                          aria-describedby={`${idPrefix}-yt-help`}
                          onChange={(e) =>
                            setSettings({
                              ...settings,
                              youtubeUrl: e.target.value,
                            })
                          }
                        />
                        <p
                          id={`${idPrefix}-yt-help`}
                          className={
                            settings.youtubeUrl && !youtubeId
                              ? "text-xs text-destructive"
                              : "text-xs text-muted-foreground"
                          }
                        >
                          {settings.youtubeUrl && !youtubeId
                            ? "That is not a YouTube video link."
                            : "Watch, youtu.be, shorts, live and embed links all work."}
                        </p>
                      </div>
                    )}

                    {settings.type === "twitch" && (
                      <div className="space-y-2">
                        <Label htmlFor={`${idPrefix}-tw-ch`}>Twitch channel</Label>
                        <Input
                          id={`${idPrefix}-tw-ch`}
                          placeholder="channelname or twitch.tv link"
                          value={settings.twitchChannel}
                          aria-invalid={!!settings.twitchChannel && !twitchChannel}
                          aria-describedby={`${idPrefix}-tw-help`}
                          onChange={(e) =>
                            setSettings({
                              ...settings,
                              twitchChannel: e.target.value,
                            })
                          }
                        />
                        <p
                          id={`${idPrefix}-tw-help`}
                          className={
                            settings.twitchChannel && !twitchChannel
                              ? "text-xs text-destructive"
                              : "text-xs text-muted-foreground"
                          }
                        >
                          {settings.twitchChannel && !twitchChannel
                            ? "Use 4–25 letters, numbers or underscores."
                            : "A channel name or a twitch.tv link."}
                        </p>
                      </div>
                    )}

                    {settings.type !== "none" && (
                      <>
                        <div className="space-y-2">
                          <Label htmlFor={`${idPrefix}-title`}>Title</Label>
                          <Input
                            id={`${idPrefix}-title`}
                            placeholder="Shadowrun RE 1.5"
                            value={settings.title}
                            maxLength={200}
                            onChange={(e) =>
                              setSettings({ ...settings, title: e.target.value })
                            }
                          />
                          <p className="text-xs text-muted-foreground">
                            Shown above the video. Empty shows “Community
                            highlight”.
                          </p>
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor={`${idPrefix}-more`}>
                            “Watch more” link (optional)
                          </Label>
                          <Input
                            id={`${idPrefix}-more`}
                            type="url"
                            inputMode="url"
                            placeholder="https://www.youtube.com/@yourchannel"
                            value={settings.moreUrl ?? ""}
                            aria-invalid={!moreUrlValid}
                            aria-describedby={`${idPrefix}-more-help`}
                            onChange={(e) =>
                              setSettings({
                                ...settings,
                                moreUrl: e.target.value,
                              })
                            }
                          />
                          <p
                            id={`${idPrefix}-more-help`}
                            className={
                              moreUrlValid
                                ? "text-xs text-muted-foreground"
                                : "text-xs text-destructive"
                            }
                          >
                            {moreUrlValid
                              ? "Empty uses the site default."
                              : "The link must start with https://"}
                          </p>
                        </div>
                      </>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label>Preview</Label>
                    <div className="flex aspect-video w-full items-center justify-center overflow-hidden rounded-lg bg-muted/30 text-center text-sm text-muted-foreground">
                      {settings.type === "none" ? (
                        <p className="px-4">
                          Nothing shows on the home page while this is off.
                        </p>
                      ) : preview ? (
                        <iframe
                          key={preview}
                          src={preview}
                          className="h-full w-full"
                          title={`${settings.type === "youtube" ? "YouTube" : "Twitch"} preview`}
                          loading="lazy"
                          allow="fullscreen"
                        />
                      ) : (
                        <p className="px-4">
                          {settings.type === "youtube"
                            ? "Paste a YouTube link to see it here."
                            : "Enter a channel to see it here."}
                        </p>
                      )}
                    </div>
                    {settings.type === "twitch" && (
                      <p className="text-xs text-muted-foreground">
                        The preview stays paused and muted.
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>

            <DialogFooter className="flex-shrink-0 items-center gap-2 border-t border-border/60 bg-background/95 p-4 sm:flex-row sm:justify-between sm:space-x-0">
              <p className="text-xs text-muted-foreground">
                {lastSaved ? `Last saved ${lastSaved}` : ""}
              </p>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setOpen(false)}
                  disabled={saving}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={saving || loadingSettings || !canSave}>
                  {saving ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Saving…
                    </>
                  ) : (
                    "Save"
                  )}
                </Button>
              </div>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
