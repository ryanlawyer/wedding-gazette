# Coding standards

Read at review, not at implementation. `scripts/codex-review.sh` puts this file at the top of every
review prompt; a reviewer checks the diff against each rule below and names any it breaks.
`CLAUDE.md` holds the project rules that apply while building.

## UI

- **Focus follows overlays.** An overlay or sheet moves focus into itself when it opens and returns
  focus to the control that opened it when it closes. A non-modal one does not trap focus: Tab can
  leave it.
- **Smallest viewport, every overlay.** A responsive layout is checked at its smallest supported
  viewport, a 320px-tall landscape phone, with each of its overlays open in turn.
- **Extra contact cancels a gesture.** A drag, pinch or swipe handler cancels when any further touch
  lands anywhere in the document, not only on its own element.

## Tests

- **A layout fix proves what is visible.** A fix for a named viewport ships with an e2e at that exact
  viewport size. It asserts the visible intersection with `visibleHeight(page, locator)` from
  `e2e/helpers.ts`, not a container's box.
