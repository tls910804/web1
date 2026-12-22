---
name: Langshorts
description: One sentence card at a time, swiped up, in the app's own gray ground, white cards and single blue.
colors:
  app-blue: "#0084fe"
  app-blue-pressed: "#0070d9"
  blue-mist: "#e6f3ff"
  blue-haze: "#8cc8ff"
  tip-wash: "#f3f9ff"
  quiz-violet: "#7c5cf0"
  answer-green: "#1f9d63"
  answer-green-text: "#1d8a55"
  answer-green-wash: "#e6f5ed"
  miss-orange: "#e4703a"
  miss-orange-text: "#c4561f"
  miss-orange-wash: "#fdeee6"
  app-ground: "#f4f5f7"
  card-white: "#ffffff"
  ink: "#191b1e"
  slate-sub: "#55595f"
  muted-gray: "#6b7077"
  track-gray: "#dcdee2"
  hairline: "rgba(31,41,55,.09)"
  chip-gray: "rgba(31,41,55,.045)"
typography:
  display:
    fontFamily: "Pretendard Variable, Pretendard, -apple-system, BlinkMacSystemFont, system-ui, Segoe UI, Roboto, sans-serif"
    fontSize: "30px"
    fontWeight: 800
    lineHeight: 1.28
    letterSpacing: "-0.03em"
  headline:
    fontFamily: "Pretendard Variable, Pretendard, -apple-system, BlinkMacSystemFont, system-ui, Segoe UI, Roboto, sans-serif"
    fontSize: "26px"
    fontWeight: 800
    lineHeight: 1.28
    letterSpacing: "-0.03em"
  sentence:
    fontFamily: "-apple-system, BlinkMacSystemFont, Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif"
    fontSize: "23px"
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: "-0.015em"
  title:
    fontFamily: "Pretendard Variable, Pretendard, -apple-system, BlinkMacSystemFont, system-ui, Segoe UI, Roboto, sans-serif"
    fontSize: "17px"
    fontWeight: 800
    lineHeight: 1.3
  body:
    fontFamily: "Pretendard Variable, Pretendard, -apple-system, BlinkMacSystemFont, system-ui, Segoe UI, Roboto, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.55
  tip:
    fontFamily: "Pretendard Variable, Pretendard, -apple-system, BlinkMacSystemFont, system-ui, Segoe UI, Roboto, sans-serif"
    fontSize: "13.5px"
    fontWeight: 400
    lineHeight: 1.6
  label:
    fontFamily: "Pretendard Variable, Pretendard, -apple-system, BlinkMacSystemFont, system-ui, Segoe UI, Roboto, sans-serif"
    fontSize: "13px"
    fontWeight: 500
rounded:
  segment: "9px"
  chip: "12px"
  tile: "14px"
  option: "16px"
  bubble: "18px"
  card: "20px"
  pill: "999px"
spacing:
  chip-gap: "6px"
  stack-sm: "8px"
  stack-md: "12px"
  card-x: "20px"
  page-gap: "22px"
  page-top: "80px"
components:
  button-primary:
    backgroundColor: "{colors.app-blue}"
    textColor: "{colors.card-white}"
    typography: "{typography.title}"
    rounded: "{rounded.pill}"
    height: "54px"
    width: "340px"
  button-primary-hover:
    backgroundColor: "{colors.app-blue-pressed}"
  button-primary-small:
    backgroundColor: "{colors.app-blue}"
    textColor: "{colors.card-white}"
    rounded: "{rounded.pill}"
    height: "36px"
    padding: "0 16px"
  button-secondary:
    backgroundColor: "{colors.card-white}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    height: "44px"
    padding: "0 18px"
  card-sentence:
    backgroundColor: "{colors.card-white}"
    rounded: "{rounded.card}"
    padding: "18px 20px 22px"
    width: "380px"
  chip-word:
    backgroundColor: "{colors.chip-gray}"
    textColor: "{colors.ink}"
    typography: "{typography.sentence}"
    rounded: "{rounded.chip}"
    padding: "3px 10px"
    height: "40px"
  chip-key-phrase:
    backgroundColor: "{colors.blue-mist}"
    textColor: "{colors.app-blue}"
    typography: "{typography.sentence}"
    rounded: "{rounded.chip}"
    padding: "3px 13px"
  tip-box:
    backgroundColor: "{colors.tip-wash}"
    typography: "{typography.tip}"
    rounded: "{rounded.chip}"
    padding: "13px 15px"
  quiz-option:
    backgroundColor: "{colors.card-white}"
    textColor: "{colors.ink}"
    rounded: "{rounded.option}"
    height: "44px"
    padding: "0 16px"
  quiz-option-correct:
    backgroundColor: "{colors.answer-green-wash}"
    textColor: "{colors.answer-green}"
  quiz-option-wrong:
    backgroundColor: "{colors.miss-orange-wash}"
    textColor: "{colors.miss-orange}"
  chat-bubble-ai:
    backgroundColor: "{colors.app-ground}"
    textColor: "{colors.ink}"
    rounded: "{rounded.bubble}"
    padding: "10px 14px"
  chat-bubble-me:
    backgroundColor: "{colors.app-blue}"
    textColor: "{colors.card-white}"
    rounded: "{rounded.bubble}"
    padding: "10px 14px"
  chat-correction:
    backgroundColor: "{colors.blue-mist}"
    textColor: "{colors.slate-sub}"
    rounded: "{rounded.tile}"
    padding: "10px 14px"
  speed-segment-on:
    backgroundColor: "{colors.blue-mist}"
    textColor: "{colors.app-blue}"
    rounded: "7px"
    height: "26px"
---

# Design System: Langshorts

## Overview

**Creative North Star: "The Page Is the App"**

The landing page wears the app's own clothes and works like it. Every section is one full-screen page that snaps into place, and each page holds one real app object at its real size: a sentence card, a swipeable deck, a quiz, an AI chat, a save card. The visitor taps, swipes and answers on the page itself. Nothing is a screenshot or a mockup frame.

The world is quiet and bright: a cool light-gray ground, white cards lifted by a soft shadow, Pretendard for everything Korean, and one strong blue for every brand action. The sentences being learned stand apart in the device's own system font, broken into gray word chips, with one blue key phrase per sentence. Color beyond blue only appears when it means something: violet asks a quiz question, green says right, orange says wrong.

Motion follows the app: blocks rise into place when a page arrives, feedback pops on a spring, presses shrink slightly. Decoration never moves by itself. There is no standing mascot; the app icon in the top bar is the only brand image.

**Key Characteristics:**
- One full-screen, scroll-snapped page per app object; headline above, working object in the middle, action below.
- Light gray ground, white radius-20 cards, one blue.
- Learned-language text in the system font, as word chips.
- Real interactions instead of pictures of the app.
- Rise and spring-pop motion only; no idle loops.

## Colors

A cool neutral world with a single saturated blue; every other hue is a state signal.

### Primary
- **App Blue** (#0084fe): primary buttons, headline emphasis words, the key-phrase chip's text and 2px inset ring, the user's chat bubbles, the focus ring, text links such as 다시 풀기 / 다시 보기, the saved bookmark. Darkens to **App Blue Pressed** (#0070d9) on hover.
- **Blue Mist** (#e6f3ff): the key-phrase chip fill, the selected speed segment, the AI correction note.
- **Tip Wash** (#f3f9ff): the 💡 tip box under each sentence.
- **Blue Haze** (#8cc8ff): the app's light blue, part of the token set; this build does not use it.

### Secondary
- **Quiz Violet** (#7c5cf0): only inside the quiz card, for the question prompt and the dashed blank.

### Tertiary
- **Answer Green** (#1f9d63) with **Answer Green Wash** (#e6f5ed): a correct answer, the filled blank and the correct option. Small text on the wash uses **Answer Green Text** (#1d8a55).
- **Miss Orange** (#e4703a) with **Miss Orange Wash** (#fdeee6): a wrong answer, used for the border on the chosen option. Small text on the wash uses **Miss Orange Text** (#c4561f).

### Neutral
- **App Ground** (#f4f5f7): page background, top bar, AI chat bubbles, theme color.
- **Card White** (#ffffff): cards, chat panel, sheet, options, secondary button.
- **Ink** (#191b1e): main text, filled progress segments, toast background.
- **Slate Sub** (#55595f): lead lines under headlines, translations, sheet meaning.
- **Muted Gray** (#6b7077): category labels, notes, footers, inactive speed buttons.
- **Track Gray** (#dcdee2): empty progress segments and the sheet grab handle.
- **Hairline** (rgba(31,41,55,.09)): 1px borders on cards and option buttons, chat header divider.
- **Chip Gray** (rgba(31,41,55,.045)): word chips, segmented-control track, close button, language-code circles.

### Named Rules
**The One Blue Rule.** App Blue is the only brand color. No second accent and no gradients; when something needs emphasis, it gets blue or nothing.

**The Signal-Only Rule.** Violet belongs to the quiz; green and orange belong to the answer states. They never decorate.

## Typography

**Display Font:** Pretendard Variable (with Pretendard, -apple-system, system-ui fallback)
**Body Font:** Pretendard Variable
**Learned-Language Font:** the device system font: the Latin system stack for English and Spanish, Hiragino / Yu Gothic for Japanese, PingFang / Microsoft YaHei for Chinese.

**Character:** Pretendard speaks Korean plainly in heavy, tightly tracked headlines. The learned sentence switches to the phone's own font, so it looks exactly as it will in the app.

### Hierarchy
- **Display** (800, 30px, 40px from 768px wide, 26px on short phones; 1.28): the first page headline, balanced over two lines, one phrase in blue.
- **Headline** (800, 26px, 36px from 768px wide, 23px on short phones; 1.28): every later page headline, same treatment.
- **Sentence** (700, 23px, 1.3, -0.015em): learned-language word chips. Its meaning-sheet heading is 26px.
- **Title** (800, 17px): primary button labels; the logo word is 700 17px.
- **Body** (400, 16px, 1.55): leads (17px from 768px), translations, sheet meaning. Chat text is 15px at 1.45.
- **Tip** (400, 13.5px, 1.6): tip box, with a bold first line.
- **Label** (500 to 700, 12 to 14px): category band, language codes (Latin stack, 700 13px), notes, quiz prompt, toast.

### Named Rules
**The Phone's Own Font Rule.** Text in the language being learned is tagged with its `lang` and set in the system font for that language. Korean UI text is always Pretendard.

**The Keep-All Rule.** Korean breaks between words only (`word-break: keep-all`), and headlines use balanced wrapping.

## Layout

The page is a vertical stack of full-height pages (min-height 100svh) with mandatory scroll snap that stops at every page. Each page is a centered column with 22px gaps (20px on desktop, 16px on short phones) and padding of 80px top, 16px sides and 40px bottom, clearing the fixed 60px top bar.

The top bar is a three-column grid: logo on the left, a segmented progress bar in the middle (one 3px segment per page, max 240px or 40vw, filled up to the current page), and a small start button on the right. Under 520px the logo word is visually hidden and the bar stretches.

App objects are 380px wide (capped at 100%) and 400px from 768px. Primary buttons are at most 340px wide. Rhythm inside a card: 26px from the band to the chips, 12px between chips, translation and tip, 6px horizontal and 8px vertical gap between chips.

**The One Object Per Page Rule.** On the landing page, each page carries one headline, one working app object and at most one action. No split hero, no feature grid.

## Elevation & Depth

A flat ground with lifted objects. One shared soft shadow raises every card, the chat panel and the secondary button; the bottom sheet casts upward; only the primary button carries a blue-tinted glow. Shadows never animate and never stack.

### Shadow Vocabulary
- **Card lift** (`box-shadow: 1px 1px 2px rgba(26,31,51,.05), 5px 8px 24px -8px rgba(26,31,51,.11)`): cards, chat panel, the next-sentence button.
- **Sheet rise** (`box-shadow: 0 -10px 30px rgba(26,31,51,.12)`): the meaning sheet sliding up inside a card.
- **Primary glow** (`box-shadow: 0 8px 20px -6px rgba(0,132,254,.5)`): the large start button only.

## Shapes

Soft, friendly rounding that gets smaller as elements get smaller: 20px cards and chat panel, 18px chat bubbles (6px on the corner next to the speaker), 16px quiz options, 14px language tiles and correction notes, 12px word chips, tip box and close button, 9px segmented track. All buttons that stand alone are full pills. Avatars, speaker buttons, language codes and answer icons are circles. Borders are 1px hairlines; state borders are 2px (key-phrase inset ring, correct or wrong option, dashed quiz blank). Cards clip their contents so the sheet slides inside them.

## Components

### Buttons
Solid, rounded and quick to press.
- **Shape:** full pill (999px).
- **Primary:** App Blue fill, white 800 17px label, 54px tall, up to 340px wide, with the primary glow and a muted note under it. A 36px small version sits in the top bar.
- **Hover / Focus:** hover darkens to App Blue Pressed (pointer devices only); press shrinks to .96-.97 in .16s; focus shows a 2px App Blue outline offset 3px.
- **Secondary:** white pill, 44px, hairline border and card lift, ink 700 15px label with a leading line icon.
- **Text link:** App Blue 600 14px, no underline (다시 풀기, 다시 보기).

### Chips
- **Word chip:** Chip Gray fill, ink sentence type, 12px radius, 40px min height.
- **Key phrase:** Blue Mist fill, App Blue text, 2px App Blue inset ring, wider padding; tappable, presses to .96 and opens the meaning sheet.
- **Speed segment:** a gray track of 1x / 0.8x / 0.6x; the selected one turns Blue Mist with blue text.

### Cards / Containers
- **Corner Style:** 20px.
- **Background:** Card White on App Ground.
- **Shadow Strategy:** card lift (see Elevation & Depth).
- **Border:** 1px hairline.
- **Internal Padding:** 18px top, 20px sides, 22px bottom.
- **Anatomy:** a band with the bold language code and an emoji category label (app data), word chips, a translation with the key word in blue, then a tip box.

### Navigation
- Fixed top bar on App Ground: logo (30px app icon, radius 8, plus 700 17px wordmark), segmented progress bar in Track Gray filling with Ink as pages arrive, small blue start button. A muted "swipe up" cue with an up-chevron sits at the bottom of the first page; its arrow nudges three times and stops.

### Quiz Card
The sentence card with one chip replaced by a violet dashed blank and a violet prompt above it. Four option pills below (44px, 16px radius, Latin 700 16px). On answer the blank fills Answer Green Wash and pops in, a result pill (green or orange icon disc and label) springs in, the right option turns green, the chosen wrong option turns orange with a strike-through, the rest dim to 60%.

### Meaning Sheet
A bottom sheet inside the card: slides up from below in .42s, 20px top corners, 36 x 4 Track Gray handle, 26px phrase heading with a speaker button, meaning in Slate Sub, full-width 44px Chip Gray close button.

### Chat Panel
Card-styled panel with a header (36px round avatar, name, muted role line, hairline divider). AI bubbles sit left on App Ground, user bubbles sit right in App Blue, each with a smaller Korean gloss line. A Blue Mist correction note shows the better sentence in bold blue. Three gray typing dots appear between turns, and each line rises in.

### Toast
Ink pill (14px radius), white 600 14px text, bottom center; fades and rises in, leaves after 1.6s.

### Motion
- **Page arrival:** a page's blocks fade in and rise 24px over .5-.6s on the out curve (`cubic-bezier(.23,1,.32,1)`) when the page is more than half visible.
- **Rise:** new cards and chat lines rise 18px over .35-.42s, card children staggered by .05s.
- **Spring pop:** answer feedback and the saved bookmark scale up from .6 on `cubic-bezier(.3,1.6,.5,1)`.
- **Reduced motion:** every animation and transition turns off; the chat shows all lines at once.

**The No Idle Motion Rule.** Nothing moves unless the visitor arrived, acted or is waiting on a reply. No floating, breathing or looping decoration.

## Do's and Don'ts

### Do:
- **Do** put one working app object on each full-screen page, at its app size (380px, 400px on desktop).
- **Do** use App Blue (#0084fe) for every primary action and headline emphasis, and nothing else for brand color.
- **Do** set learned sentences as word chips in the system font with the right `lang`, with one blue key phrase.
- **Do** use Answer Green Text (#1d8a55) and Miss Orange Text (#c4561f) for small text on their washes.
- **Do** bring blocks in with the rise motion and confirm answers with the spring pop.

### Don't:
- **Don't** use Quiz Violet (#7c5cf0) outside the quiz, or green and orange outside answer states.
- **Don't** add floating, breathing or bobbing loops, or a standing mascot figure; the app icon is the only brand image.
- **Don't** add a second accent color, gradients, or extra shadows beyond the three in Elevation & Depth.
