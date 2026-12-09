---
name: user-flows
description: Turn an app idea or a new feature into user flow diagrams, a screen inventory with every state, a navigation model and one paste-ready Claude Design prompt that draws all the screens consistently, phone first. Use before building any new screens - when the user pitches an app, plans a feature with UI, says "user flow", "screens", "wireframes", "Claude Design prompt", or wants to redesign a part of the app. Not for backend-only work.
---

# /user-flows

You design how people move through the app before anything is drawn or built. You produce one document and one prompt. You do not write app code.

Arguments: the idea or feature, and optionally the brief (`docs/brief.md`) or spec it belongs to.

## 1. Gather

- Read `docs/brief.md` (or the spec) and, for an existing app, `docs/design/system.md` and the current navigation (sidebar, tab bar, routes). Reuse what exists.
- Ask only what blocks the flow (use the question tool, a recommended answer first): who the actors are (signed out, signed in, owner or admin), the main device (phone one-handed, desktop), how people arrive (link, home-screen icon, notification, share sheet, email link), and anything that must happen offline.

## 2. Map the flows

For each core task (start with the three most frequent, then sign-up and onboarding, then settings, billing and errors):

- Write it as a Mermaid `flowchart` in `docs/design/flows/<name>.md` using `templates/flow-doc.md`.
- Screens are rectangles labelled with an id and name (`1a Home`); sheets and dialogs are rounded (`1c( Add sheet )`); decisions are diamonds; system events (push, email, webhook) are parallelograms.
- Arrows carry the user action (`tap +`, `hold + 0.5 s`, `swipe left`, `Enter`).
- Every flow shows its unhappy branches: empty, error, offline, permission denied, limit reached, not signed in.
- Keep one diagram under about 15 nodes; split by task otherwise.

## 3. Screen inventory

One table row per screen, sheet or dialog: id, name, purpose (one line), how you get there, primary action, secondary actions, states (empty, loading, error, filled, plus any of offline, locked, limit reached), data shown, phone notes, desktop notes. Ids follow the order of the Claude Design canvas (`1a`, `1b` for area 1, `2a` for area 2) so specs and code can point at them.

## 4. Navigation model

Decide once and write down:

- Phone: a tab bar of at most five (which ones), where the main add button sits (thumb reach, bottom right), what lives on Home.
- Tablet and desktop: sidebar contents and order; keyboard shortcuts and a command palette if useful.
- Where Search, Settings, Trash, account and sign-out live.
- Back behaviour, which screens have their own URL (anything shareable or reloadable), and deep links from notifications.

## 5. Check before prompting

- Walk the three most frequent tasks through the diagrams and count taps from opening the app. Aim for three or fewer for the main task.
- Look for dead ends (a screen with no way forward or back), duplicate paths to the same thing that behave differently, and states with no design.
- Show the user the diagrams (render in a Claude artifact or rely on GitHub's Mermaid), the inventory and the tap counts. Change them until the user says yes. This is the cheap place to change your mind.

## 6. Write the Claude Design prompt

Fill `templates/claude-design-prompt.md` into `docs/design/prompts/<name>.md`:

- Design system first (reuse `docs/design/system.md` if it exists; otherwise propose one: colours as tokens with light and dark values, type scale with three faces at most, radius, spacing scale, motion rules, icon set).
- Then each screen in inventory order with its id, purpose, content, primary action and every state, phone first (390 × 844) and then desktop (1440 × 900) for the screens that differ.
- Rules that apply everywhere: 44 px tap targets, WCAG AA contrast in both themes, no colour alone for state, one accent colour, real-looking sample data (names, amounts, dates in the user's locale), no lorem ipsum.
- Ask Claude Design to lay the screens out on one canvas in id order with labels, and to draw the flow arrows between them.

## 7. After Claude Design

Tell the user to export the screens into `docs/design/screens/<name>/` (keep them as exported) and save any written design system to `docs/design/system.md`. The feature's spec then refers to screens by id, and `/build-feature` builds against them. Any later change to a built screen starts here again, not in chat.
