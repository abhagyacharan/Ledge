# Claude Design prompt: "Install Ledge" page

Paste everything below the line into the same Claude Design chat that is redesigning the Ledge site (`site-redesign.md`). It asks for one new page in that design. Once final, it gets built as a public page at `/install` (no sign-in needed) and real screenshots are taken on an Android phone and an iPhone.

---

Please design one more page for the Ledge site: **Install Ledge**, at `/install`. It shows people how to put Ledge on their phone's home screen so it opens like an app. Build it from the design you've just made for the main page. Use the same nav (no pill: the wordmark, links floating as plain text, Sign in and Start free), the same footer, type, colours, light theme, line icons, dark panels and quiet motion. It should feel like part of the same site, not a help-centre article.

## What installing does (every claim must stay true to this)

- Ledge is a web app. "Installing" adds it to the home screen from the browser; there's nothing to download from a store yet. A Play Store listing is coming later; don't mention dates.
- Once added, Ledge:
  - gets its own icon;
  - opens full screen with no browser bars;
  - has its own place in the app switcher;
  - shows a friendly offline page when there's no network.
- **Reminders:** on iPhone, push reminders work only after Ledge is added to the Home Screen (iOS 16.4 or later). On Android they work in the browser too, but the installed app is nicer. After installing, people turn reminders on in **Settings › Notifications**.
- It's the same account and the same data as the website. Nothing to sync, nothing to set up again.

## Page structure

1. **Header.**
   - Eyebrow: "Install".
   - Headline: give me 2 or 3 options in the site's voice, for example "Ledge on your home screen. Thirty seconds."
   - One-line lead: no app store, same account, opens like an app.

2. **The toggle: Android / iPhone.**
   - A segmented control at the top, large and easy to tap.
   - Preselect it from the visitor's device: iPhone for iOS, Android otherwise. Remember the choice if they switch.
   - Switching crossfades the phone and the steps. The page doesn't jump in height; reserve the space.

3. **The steps: one phone, step by step.**
   - On the left, a numbered list of steps. On the right, a large phone frame showing the real screenshot for the active step.
   - Clicking a step, or scrolling past it, swaps the screenshot with a short crossfade.
   - Highlight the exact place to tap with an orange ring or a soft pulsing dot on the screenshot, sitting over the real button.
   - The step list shows progress ("Step 2 of 4").
   - On phones, it becomes a swipeable card carousel: phone screenshot on top, step text under it, dots and Next/Back buttons. Don't use horizontal page scroll.

   **iPhone (Safari):**
   1. Open Ledge's address in **Safari**. Show the address bar with the site loaded.
   2. Tap the **Share** button (the square with an arrow). On newer iOS it may sit behind the **⋯** button first; design so the screenshot decides.
   3. Scroll down and tap **Add to Home Screen**.
   4. Keep the name "Ledge" and tap **Add**. If an **Open as Web App** switch is shown, leave it on.
   5. Done: the Ledge icon is on the Home Screen. Tap it to open.

   Note under the steps: "Using Chrome on iPhone? Tap Share in the address bar, then Add to Home Screen."

   **Android (Chrome):**
   1. Open Ledge's address in **Chrome**.
   2. Tap the **⋮** menu (top right).
   3. Tap **Install app** (on some phones it says **Add to home screen**).
   4. Tap **Install** in the box that appears.
   5. Done: Ledge is on your home screen and in your app drawer.

   Note: "Chrome may also offer Install at the bottom of the screen; that works too."

   The exact button names and positions get checked on real phones when the screenshots are taken. Design the steps so a label can change without breaking the layout.

4. **"You're in" strip.** Three small cards with icons:
   - **Turn on reminders:** Settings › Notifications, then Done and Snooze from the notification.
   - **Opens full screen:** no browser bars, its own place in the app switcher.
   - **Same account everywhere:** your laptop and phone show the same tasks, money and journal.

5. **Trouble? (a short accordion)**
   - **"I don't see Add to Home Screen."** On iPhone, make sure you're in Safari (or Chrome on iOS 16.4+), not inside another app's browser such as Instagram or Gmail. Open the link in Safari first.
   - **"I don't see Install app."** Update Chrome, and make sure the page is fully loaded. You can always use Add to home screen from the ⋮ menu.
   - **"Reminders don't arrive on iPhone."** Open Ledge from the Home Screen icon (not Safari), then turn reminders on in Settings › Notifications.
   - **"How do I remove it?"** Long-press the icon and remove it, like any app. Your account and data stay safe.

6. **Call to action band.** "Don't have an account yet?" with a **Start free** button. Signed-in people can just tap **Open Ledge**.

7. **The footer**, the same as the main page (with Terms, Privacy, Refunds, Contact).

Also show where the page is linked from:

- the main page's footer ("Install on your phone", Product column);
- the bento card "Installs like an app" ("How to install →");
- the FAQ ("Will it remind me on my phone?").

## Screenshots

All phone pictures are real screenshots, taken after your design is final. Draw clearly labelled placeholders, one per step per platform (about 10 in total).

- Frames: a modern iPhone with a Dynamic Island, and a modern Android phone with a punch-hole camera, both in light mode.
- Use the same frame style as the main page's phone mockups, so the two pages match.
- Give me the exact pixel size of each screenshot slot, and where each tap highlight sits, as a percentage of the screenshot. That way the highlight can be placed on the real image later.

## Layouts and motion

- Design it at desktop (1440) and phone (390). Phone is the main case: most visitors open this page on the phone they're installing on.
- Tap targets at least 44px. No horizontal page scroll.
- Motion: the crossfade between steps and the platform switch, and the tap-highlight pulse. With reduced motion, use no pulse and swap instantly.

## Don't

- Don't invent store badges, download counts or ratings.
- Don't say "download". Nothing is downloaded from a store.
- Don't show any browser or phone brand logos beyond the generic phone frames.
- Don't use the pill nav or a dark theme for the page.

## Deliver

- The page at desktop and phone width, for both iPhone and Android.
- Each step's state.
- The Trouble accordion open.
- A short note listing the copy, the screenshot slots with their sizes, and the tap-highlight positions.
