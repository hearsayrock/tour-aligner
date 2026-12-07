---
name: touraligner-design-system
description: Build or change TourAligner UI (components, pages, layouts, styles) using the design system tokens instead of hard-coded colours, radii, shadows or fonts. Use for any visual work in the app, including new screens, edits to existing screens, and the artist profile. Not for copy (use write-touraligner-content) and not for backend or data work.
---

# TourAligner design system

Read this whole file before writing or changing UI. These are shared project instructions for every agent. Follow explicit task instructions when they override a preference here, but do not skip the token rule.

## The one rule

**Pull every colour, radius, shadow, spacing step and font from the design system tokens. Never type a hex or rgb value for a TourAligner colour in app code.**

The tokens are the single source of truth. They reach the app three ways, and all three read the same values:

| You are writing | Use |
|---|---|
| Tailwind classes | Token utilities: `bg-page`, `bg-surface`, `text-ink`, `text-text-secondary`, `border-border`, `bg-brand text-on-brand`, `rounded-full`, `rounded-ds-2xl`, `shadow-hard` |
| Plain CSS or inline style | `var(--tads-ink)`, `var(--tads-border)`, `var(--tads-radius-2xl)`, `var(--tads-shadow-hard)` |
| Fonts | `font-ds-display` (Barlow Condensed), `font-ds-sans` (Figtree), `font-ds-mono` (JetBrains Mono) |

Where they live: `design-system/tokens.json` is the source. `npm run ds:sync` generates `design-system/tokens.app.css` from it. Never edit the generated file by hand and never edit `tokens.json` to suit one screen. A new or changed token is a design system change: tell the developer and let the designer update the design system.

If the colour you want is not a token, **use the closest token and say so in your summary.** Do not invent a hex. Do not use arbitrary Tailwind values such as `bg-[#FD6A2F]` or `text-[#666]`. Do not use the old palette (`#FD6A2F`, `#888888`, `#E8E8E8` written out as literals): use `bg-brand`, `text-muted`, `border-border`.

Allowed exceptions, each with a one-line comment saying why:
- Third-party brand colours (for example Google and Apple sign-in buttons).
- HTML email templates and other places CSS variables cannot work. Copy the token's value from `tokens.json` and name the token in a comment.
- Colours inside image or SVG files.

## The app is neutral, with a few warm touches. Warm colours are mostly for marketing.

**This is the most important taste rule.** The product (dashboard, inbox, calendar, settings, events, venues, admin, sign-in) must read as clean white, gray and ink with one spot of orange. It must not look vintage, beige or brown.

- **Use the Light theme in the app.** That is the default: set no `data-theme` at all. Do not add `data-theme="cream"` or `data-theme="cocoa"` to any app screen, layout, sidebar, header or panel. Those two are for marketing pages and decks, and only when the designer asks.
- **These tokens are marketing only, apart from the touches below.** Do not use them in app screens: `cream`, `cocoa`, `cocoa-2`, `peach`, `terracotta`, `rust`, `sand`, `sand-light`, `sage-light`, `warm-border`, `warm-text`.
- **Approved warm touches in the app (designer's call, Dec 2026).** Keep them small and few. The sidebar's selected row is `sand-light`, its group labels are `warm-text` and its right edge is `sand-light`. The line under page titles is `sand`. Profile icon tiles (Your Studios, the profile picker) are `sage-light` with a `cocoa` icon. Add another only when the designer asks. Never a page ground, panel, band, button or large fill, and never more than one new warm element per screen.
- **`brand` orange means "do this".** The one primary button on a view, and little else. Selected navigation, tabs and rows use neutrals (`ink`, `surface-2`, `border-strong`).
- **`brand-text` is not a decoration colour.** Eyebrows, labels, icons, headings and counts use `ink`, `text-secondary` or `text-subtle`. Use `brand-text` only where something must read as an orange link.
- **`brand-tint` is rare.** Brand badges and one small highlight. Never a panel, band, card or selected state.
- Status colours (`success`, `warning`, `danger`, `info`) are for real status only.

**Exception: artist setup.** The setup flow (`src/components/studio/ArtistSetup.tsx`, used by onboarding and Add artist) is meant to be Cocoa, with `data-theme="cocoa"` on its root and cream, peach and brand orange as that theme gives them. The sidebar around it stays Light. The design reference is the prototype's setup flow (`tour-aligner-prototype`, "Preview setup"). Do not carry the Cocoa look to any other app screen.

If a screen you are working on already breaks these rules, say so. Fix it only if the task is about that screen's look.

## Keep surfaces quiet

Outside the artist profile:

- The default ground is `page`. Most things sit directly on it.
- Use `surface` (a card or panel) only when a group of content must read as one object. Do not wrap every section in a card. Never nest a `surface` in a `surface`; use spacing or a `border` hairline.
- `surface-2` is for insets (an input well, a muted badge, a selected row). Not a page background.
- At most one featured card per view gets the 1.5px `edge` border plus `shadow-hard`. Normal cards get a 1px `border` and no shadow, or `shadow-card`.
- No gradients and no blurred glows.

## Reuse before you build

- Look for an existing component first (`src/components/ui/primitives.tsx`, then similar screens). Extend it; do not make a second version.
- Spacing, text sizes and widths come from the Tailwind scale or the design system type styles. No one-off values such as `text-[13px]`, `p-[18px]` or `rounded-[12px]`.
- If no token fits, stop and tell the developer. Do not invent a value.
- Change only what the task needs. A colour or spacing fix belongs in the one shared place, not copied onto each screen.

## Build rules that are easy to get wrong

- **Labels on fills.** `brand`, `terracotta` and `sage` fills take `on-brand` (ink), never white. `danger` takes `on-danger` (white).
- **Orange text.** When orange text is truly needed it is `text-brand-text`, never `text-brand` (it fails contrast on light grounds).
- **Radii.** Every button, badge and pill is fully round (`rounded-full`). Cards are `rounded-ds-2xl` (20px), feature panels `rounded-ds-3xl` (28px), fields `rounded-ds-lg` (10px). The `ds-` prefix is deliberate: the plain `rounded-2xl` and `rounded-lg` still mean Tailwind's own sizes on old screens, so old screens do not shift. Never the old 12px button.
- **Buttons.** Height 48px by default (58 large, 38 small), a 1.5px `edge` border, label in Barlow Condensed 800 uppercase. Hover lifts 2px up and left and shows `shadow-hard`. Reuse the shared Button; do not restyle a `div`.
- **Type.** Barlow Condensed 800 uppercase for page titles and buttons. Figtree for body and fields. JetBrains Mono uppercase for eyebrows and small labels. Body copy, field labels and card headings stay sentence case.
- **Grounds.** `data-theme="cream"` or `"cocoa"` on a container switches every semantic token. Do not hand-pick dark-mode colours.
- **Focus.** Keep the visible focus ring (3px solid `edge`, offset 4px on buttons).
- **Reduced motion.** Hover lifts and transitions stop under `prefers-reduced-motion`.

## The artist profile is different

Everything inside the public artist profile and its editor (`src/components/profile-page/artist/` in the real app, `src/components/touraligner/` in the prototype) uses **two layers**:

- **TourAligner chrome** (buttons, tab pills, sheets' structure, the logo, radii, shadows, fonts for UI) uses the design system tokens.
- **The artist's own expression** (their colours, hero photo, headline font, layout) is **data**. It comes from the artist's saved theme as `--ta-*` CSS variables on the profile root. Never replace those with tokens, and never hard-code an artist colour.

Do not use `--ta-*` variables outside the profile.

## No drive-by restyling

When the task is a design cleanup, fix every screen the task names, completely. When the task is something else (a bug, a data change), leave surrounding styling alone and mention what still breaks these rules.

## Before you finish

1. Search your own diff for hard-coded colours. From the repo root:
   ```bash
   git diff -U0 | grep -nE '#[0-9A-Fa-f]{3,8}\b|\[#|rgba?\('
   ```
   Every hit must be an allowed exception with a comment, or removed.
   Then check you added no warm or marketing styling to an app screen:
   ```bash
   git diff -U0 | grep -nE '^\+.*(data-theme="(cream|cocoa)"|(cream|cocoa|peach|terracotta|rust|sand|warm-)|brand-tint|brand-text)'
   ```
2. Run `npm run lint` and `npx tsc --noEmit`.
3. Look at the screen at phone width and desktop width.
4. In your summary, list any place you used a nearest-token substitute or an exception.
