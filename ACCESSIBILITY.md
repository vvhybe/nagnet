# If the page is in your way

People open this page when their internet is broken, often on a phone and in a bad mood. Some of them also can't see it,
can't use a mouse, need letters twice as large, or get sick from things that move. They need the answer just as much.

We aim for [WCAG 2.2](https://www.w3.org/TR/WCAG22/), level AA. Nobody has audited the page, so this is no claim that it
gets there. Below is what it does, how we know, what nobody has tried, and where it falls short.

## Tell us

If something kept you from your answer, or made you unwell,
[there is a form for it](https://github.com/vvhybe/nagnet/issues/new?template=barrier.yml). It needs a GitHub account.
Without one, [write to us here](https://vvhybe.com/contact/).

Say what you wanted to do, and what happened instead. The browser and what you use with it help us find it, if you don't
mind naming them. You never have to say why you use it.

One person looks after this app, so we can't promise you a date. But we can promise an order: whatever keeps somebody
from the verdict comes before anything new. If there is a way around it, you hear about that first, and it isn't called
mended until you had the chance to try.

## What it does

- **With a keyboard:** <kbd>Tab</kbd> reaches everything that can be pressed and shows where you are. <kbd>Esc</kbd>
  closes the small windows and puts you back. <kbd>/</kbd> goes straight to the console, where everything can be typed.
- **With a screen reader:** the verdict is announced when it changes, and so is an alarm at the top. Every stop on the
  line, every chart and every warning light says in words what it shows. Each panel starts with a heading.
- **Without colours:** how bad something is has a word or a shape of its own, as well as a colour.
- **Without motion:** if your device asks for less of it, the light behind the page stands still, nothing blinks and no
  number rolls.
- **Larger:** zoomed to 400%, it becomes one column, and nothing runs over the edge.
- **Light or dark:** as your device has it.
- **Without the insults:** "stop nagging" leaves the facts and nothing else.

## How we know

[A test](tests/e2e/everyone.spec.ts) runs on every change. It lets [axe](https://github.com/dequelabs/axe-core) look at
five pages in light and dark, with the line well, dead, and after a speed test. It walks through the page with
<kbd>Tab</kbd> from one end to the other, and it zooms in to 400%. Such a test finds the simple mistakes. Whether the page
makes sense to somebody who can't see it, no program can tell.

On 31 December 2026 we also measured every text against what is really painted behind it, the light included. The faintest
has a contrast of 4.7 to 1, where 4.5 is asked for.

## What nobody has tried

- **A screen reader, by ear.** We read what the browser hands to one. Nobody has listened to it yet, with NVDA, JAWS,
  VoiceOver, TalkBack or any other.
- **Voice control, a switch, an eye tracker.**
- **Safari.** There is no Mac and no iPhone here.

If one of these is how you use the web, half an hour of yours is worth more than all of the tests above.

## Where it falls short

- **Two keys do something on their own**, and can't be switched off: <kbd>r</kbd> starts a test, and <kbd>/</kbd> goes to
  the console. If you talk to your computer, a stray "r" can cost you up to 450 MB. With "save data" on, it is 37 MB.
- **The list of companies is long.** On a computer it takes more than forty presses of <kbd>Tab</kbd> to get past it. The
  headings, or <kbd>/</kbd>, are the way around.
- **Letters at twice the size on a narrow screen**, set in the browser and not by zooming: some rows run over the edge, and
  the page has to be pushed sideways.
- **The readings in small print** are 11 pixels high. They grow with the letter size of your browser.
- **It only speaks English.**

## If you change the page

- A real button for what does something, a real link for what leads somewhere, and headings in their order.
- An icon that stands alone says in words what it means. One that only decorates is hidden from screen readers.
  [`bits.tsx`](src/ui/bits.tsx) has the ones we use.
- A colour never says something that nothing else says.
- What moves has a version that stands still, for those who ask for less motion.
- Try it with the keyboard alone, 320 px wide, in light and in dark. If you use a screen reader, tell us what you heard.
