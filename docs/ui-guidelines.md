# UI guidelines for shadowrunfps.com

Checklists to follow when building or changing UI. They come from four design-tip lists the site owner collected, so treat them as a prompt to check against, not a spec. Each item says where it stands in this project.

Status: **Done** (built and checked), **Partial**, **Open** (worth doing), **Skip** (does not fit a read-only stats site).

Site rules that win over any tip: keep the retail Shadowrun art and type, keep motion short (about 200–350ms), and honor `prefers-reduced-motion` on everything that moves.

## 1. Thirteen microinteractions

| # | Tip | Status | Where |
|---|-----|--------|-------|
| 1 | Button press | Done | `components/ui/button.tsx` (press-scale) |
| 2 | Tab indicator | Done | `components/ui/sliding-tabs.tsx` |
| 3 | Number counter | Done | `components/ui/animated-number.tsx` |
| 4 | Expanding cards | Done | match cards, Rivals opponent rows, `components/ui/collapse.tsx` |
| 5 | Magnetic buttons | Open | hero Download button only |
| 6 | Mouse spotlight | Open | home bento and Highlights cards, desktop only |
| 7 | Icon morphing | Partial | Refresh and Copy link use `icon-swap.tsx`; mobile menu toggle not done |
| 8 | Expanding buttons | Open | |
| 9 | Slide direction | Done | game tabs and scoreboard stat views |
| 10 | Animated sorting | Done | `hooks/use-flip-list.ts` on leaderboard and scoreboards |
| 11 | Drag and drop | Skip | only the admin FAQ and post reorder, which is mouse-only |
| 12 | Interruptible animations | Done | use CSS transitions or WAAPI that can reverse mid-way |
| 13 | Animated undo | Done | admin post delete: Undo toast and a Recently deleted list |

## 2. High-craft transitions, part one

| # | Tip | Status | Notes |
|---|-----|--------|-------|
| 1 | Toggle squash | Skip | no toggles on the public site |
| 2 | Hold to confirm | Done | admins: "Delete forever" in the post manager (`components/ui/hold-button.tsx`) |
| 3 | Magnetic button | Open | same as item 5 above |
| 4 | Tap pill glide | Done | sliding tabs |
| 5 | Skeleton handoff | Done | shaped skeletons in `page-skeletons.tsx`, fade into content |
| 6 | Button to progress | Done | Refresh spins then shows a check; the installer link says "Download starting" |
| 7 | Origin-aware menu | Partial | dropdown menus grow from their button; sheets do not yet |
| 8 | Search expand | Open | player search on the leaderboard |
| 9 | Velocity tilt | Skip | |
| 10 | Liquid heart | Skip | no likes |

## 3. High-craft transitions, part two

| # | Tip | Status | Notes |
|---|-----|--------|-------|
| 1 | Dark mode wipe | Skip | no theme toggle |
| 2 | Number odometer | Partial | count-up exists; digits do not roll |
| 3 | Text decode | Open | optional, for hero or rank reveals |
| 4 | Drag lift | Done | admin post manager, with `@dnd-kit`; the row menu moves posts without dragging |
| 5 | Avatar fan-out | Partial | `components/compare/player-fan-out.tsx` is wired into Compare; not yet reviewed |
| 6 | Toast stack | Open | only if several toasts can show at once |
| 7 | Swipe actions | Open | swipe between scoreboard stat views and between games |
| 8 | Checkmark draw | Partial | Copy link morphs to a check; the stroke is not drawn |
| 9 | Carousel depth | Done | the phone Highlights strip: inactive cards sit back |
| 10 | Delete collapse | Done | admin post manager: the row folds shut, and Undo folds it open |

## 4. Twenty signs a design is AI slop (avoid)

1. Arrows on every button
2. Little dots between words
3. Overusing eyebrows
4. Cream backgrounds
5. One italic word in the headline
6. Sparkle icons
7. Everything in a card
8. The word "quiet"
9. Numbered sections
10. Pulsing green dots
11. Blurry glows behind the hero
12. Instrument Serif
13. Colored left borders
14. Three icon cards in a row
15. Pills above the headline
16. The word "real"
17. Made-up stats
18. Two-word sentences
19. Sections fading in on scroll
20. Dithering

Cleaned up: dot separators between words (use a word, a comma or spacing), the home page's eyebrow labels and scroll fade, and the bouncing hero chevron. Troubleshooting has no repeated heading or boxes inside boxes. Commands there copy with a tap, and each fix has its own link. Never invent stats: every number on the site must come from the leaderboard data.

## 5. Buttons

All buttons come from `Button` in `components/ui/button.tsx`. The `.btn` classes in `app/globals.css` give them the shadow, the springy press and the focus outline. Primary buttons use the `primary` theme colour, with a 10px radius and a 44px default height. A link that acts as a button uses `Button asChild`.

Every Download button uses `DownloadButton` in `components/download-button.tsx`, which sets the `download` variant in `components/ui/button.tsx`: the primary button face that brightens and lifts 1px on hover, and the icon nudges down 2px. Callers choose only the size (`sm` in the nav, `lg` in the hero, bento card, mobile menu and download page) and width. Do not add a one-off Download style, and keep other buttons on the standard `Button` variants. The one exception is "Buy on Xbox" on the home page: it sits beside the launcher button, so it uses the same variant in Xbox green.

Tailwind 3.3 note: write a child-icon hover as `[&:hover_svg]:...` (the button is hovered), not `hover:[&_svg]:...` (which hovers the icon itself).
