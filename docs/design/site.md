# The public site: a ruled page

How `/welcome` and `/install` are laid out and why. Styles: `src/modules/site/site.css`. Copy: `src/modules/site/content.ts`. This is a refinement of the site built from O's canvas on 2026-12-03, not a new look: the same palette, faces, app pictures, orange dots, section order and big footer word.

## What was wrong (looked at on 2026-12-30 at 1440, 1920 and 390 px)

| Finding                                                                                                              | Fix                                                                             |
| -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Five different left edges at 1440 px (81, 191, 271, 313 and 378), and headings that switched between left and centre | One column. Every section starts on the same edge                               |
| `zoom: 0.8` shrank small text to 9 to 11 px on laptops                                                               | No zoom. Real sizes, nothing a visitor reads under 13 px                        |
| Headline letters touched (tracking of -0.045em)                                                                      | -0.025em and a little more line height                                          |
| Every section had an orange label, an italic word and a fade-in, so none of them meant anything                      | No labels. The italic appears three times. Few things move on scroll            |
| Orange dots in six places, often running behind text                                                                 | First screen, last screen and Premium's empty corner, never behind reading text |
| Two dark panels one after the other                                                                                  | One dark panel, the tour. Capture sits on the page                              |
| Ten feature cards, four of them repeating another section; the reminders card was empty for part of its loop         | Six cards. Nothing on the page is said twice                                    |
| Eight roadmap cards with eight "Building now" and "Coming soon" tags                                                 | One ruled list under "Coming next" (posters since 2027-01-01)                   |
| The hero's cards covered the greeting and the + button in the app picture; the hero had no way to start              | The cards sit where the picture is empty; Start free is the main button         |

## The idea

A ledger is a ruled page: one margin, thin lines, figures that line up. So the page has **one column**, **hairlines** instead of boxes wherever a list is a list, and **one job per typeface**.

- **Bricolage Grotesque** says it: headings and big figures.
- **Geist** explains it: everything you read.
- **IBM Plex Mono** counts it: money, times and keys only, never labels.
- **Instrument Serif italic** is the person writing: "calm", "Write" and "Thank yourself tomorrow." Nowhere else.
- **Orange** marks what to do next or what to look at. It is not decoration, apart from the dots.

## Tokens

| Token   | Value                                                                                                |
| ------- | ---------------------------------------------------------------------------------------------------- |
| Column  | 1440 px at most, side gutter 20 to 80 px, 12 columns with a 24 px gap                                |
| Type    | hero 44 to 84, section 34 to 58, sub 24 to 30, card 19, lead 17 to 20, body 16, small 14, figures 13 |
| Space   | 4, 8, 12, 16, 24, 32, 48, 64, 96; sections are 112 to 196 px apart                                   |
| Corners | 12 px inside a card, 20 px for a card, 32 px for a panel, full for buttons and switches              |
| Buttons | 56 px main, 48 px inside a card, 44 px small                                                         |
| Motion  | 200 to 450 ms, ease-out. Nothing waits for an animation to be readable                               |

Colours are unchanged, in light and dark, plus two used only in Coming next: turmeric `#ffc53a` and coriander `#0e5f42` (squares: `#17825a`, `#35b07c` in dark).

## Layout patterns

1. **Head with a control:** heading and line on the left, the switch on the right at the same baseline. The tour. On `/install` the switch is centred over the phone it changes.
2. **Margin and entries:** heading in the left four columns, ruled rows in the right eight. FAQ, trouble list.
3. **Side by side:** hero and capture.
4. **Cards** only when the thing inside is a picture of the app or a price.
5. **Posters:** Coming next only. Three flat colours, the same in both themes, each with a small picture of the feature at work.
6. **Centred:** pricing only, two tall cards.

## Changed on 2027-01-01 (O)

O liked the refined site and asked for five things:

- **Navbar hovers.** Sign in gets the logo's orange rule, drawn from the left and leaving to the right. In Start free the label steps aside and a dark circle with an orange arrow opens: the hero button with its colours swapped. The button keeps its size. Keyboard focus shows the same.
- **Capture:** bigger words (heading up to 80 px, steps up to 20 px) beside a smaller demo (580 × 572 px, was 736 × 664). A card's fields sit beside its title when they fit, which is what made the room.
- **Coming next** was too plain as a ruled list. Now three posters, and five pictures drawn from the hero's square dots for After that (`components/coming-next.tsx`; each picture is a few lines of letters). They play once on scroll and again on hover.
- **Pricing** goes back to tall centred cards with the dots in Premium's empty corner, never behind its list.
- **More space between sections:** about half as much again on laptops and wider, a quarter more on phones.

## Found by looking again, and fixed

- The longest voice example spilled over the demo's own buttons on laptops. The demo now has the height that example needs.
- On small laptops the reminder card covered the Trash tile in the app picture. There it drops its Done and Snooze buttons and sits in the empty part.
- The phone's round corners cut into the app's tab bar when the phone was small. The corners now shrink with the phone.
- The words inside the dark and orange panels sat 12 px off the page's edge on wide screens. Every section heading now shares one left edge, measured at eight sizes from 360 to 1920 px.
- The phone frame on `/install` disappeared in dark mode. It has a thin edge.

## Kept from earlier decisions (O, 2026-12-03)

The hero fills the first screen; on a phone the phone comes right under the heading, whole, with no cards over it; the tour has its words left and the laptop and phone side by side at one height; each section fits one 1920 × 1080 screen; the dark switch with the light knob; the rolling price and the underlined monthly figure; the rising "Ledge." in the footer; the short phone layout of `/install`.
