import { expect, fixture } from '@open-wc/testing';
import { html } from 'lit';
import { scrollIntoView } from './scroll.js';

// The data-grid spike's measurements: a 43px cell fully hidden under a 44px sticky header, and a 176px
// cell under 177px of pinned columns.
const HEADER = 44;
const PINNED = 177;
const CELL_HEIGHT = 43;
const CELL_WIDTH = 176;
const CONTENT = 2000;

/** A scroller shaped like a data grid: a sticky header row, sticky pinned columns at the inline start, one cell. */
async function grid(dir: 'ltr' | 'rtl') {
  const scroller = await fixture<HTMLDivElement>(html`
    <div dir=${dir} class="scroll-test" style="width: 400px; height: 300px; overflow: auto; border: 3px solid black">
      <style>
        /* Classic scrollbars that take room, where the engine allows it. Headless engines often draw overlay ones. */
        .scroll-test::-webkit-scrollbar {
          width: 16px;
          height: 16px;
        }
        .scroll-test::-webkit-scrollbar-thumb {
          background: gray;
        }
      </style>
      <div
        class="header"
        style="position: sticky; top: 0; z-index: 2; width: ${CONTENT}px; height: ${HEADER}px; background: gray"
      ></div>
      <div style="display: flex; width: ${CONTENT}px; height: ${CONTENT}px">
        <div
          class="pinned"
          style="position: sticky; inset-inline-start: 0; z-index: 1; flex: none; width: ${PINNED}px; background: silver"
        ></div>
        <div style="position: relative; flex: none; width: ${CONTENT - PINNED}px">
          <div
            class="cell"
            style="position: absolute; inset-block-start: 600px; inset-inline-start: 600px;
              width: ${CELL_WIDTH}px; height: ${CELL_HEIGHT}px; background: white"
          ></div>
        </div>
      </div>
    </div>
  `);

  return { scroller, cell: scroller.querySelector<HTMLElement>('.cell')! };
}

/**
 * The scroller's client box (inside its borders and scrollbars) in viewport pixels. Found from the inline-start border
 * rather than `clientLeft`, which WebKit leaves short of a left-hand RTL scrollbar.
 */
function clientBox(scroller: HTMLElement) {
  const rect = scroller.getBoundingClientRect();
  const style = getComputedStyle(scroller);
  const top = rect.top + scroller.clientTop;
  const left =
    style.direction === 'rtl'
      ? rect.right - parseFloat(style.borderRightWidth) - scroller.clientWidth
      : rect.left + parseFloat(style.borderLeftWidth);
  return { top, left, bottom: top + scroller.clientHeight, right: left + scroller.clientWidth };
}

/** Scrolls so the cell's top sits `block` px below the client box's top, and its inline start `inline` px in. */
function place(scroller: HTMLElement, cell: HTMLElement, block: number, inline: number) {
  const box = clientBox(scroller);
  const rect = cell.getBoundingClientRect();
  const rtl = getComputedStyle(scroller).direction === 'rtl';
  const left = rtl ? box.right - inline - rect.right : rect.left - (box.left + inline);
  scroller.scrollBy({ top: rect.top - (box.top + block), left: rtl ? -left : left, behavior: 'auto' });
}

/** Pixels of the cell's height and width that the header, the pinned columns, a scrollbar or the clip covers. */
function hidden(scroller: HTMLElement, cell: HTMLElement) {
  const box = clientBox(scroller);
  const rtl = getComputedStyle(scroller).direction === 'rtl';
  const header = scroller.querySelector('.header')!.getBoundingClientRect();
  const pinned = scroller.querySelector('.pinned')!.getBoundingClientRect();
  const rect = cell.getBoundingClientRect();
  const top = Math.max(box.top, header.bottom);
  const left = rtl ? box.left : Math.max(box.left, pinned.right);
  const right = rtl ? Math.min(box.right, pinned.left) : box.right;
  const shownHeight = Math.max(0, Math.min(rect.bottom, box.bottom) - Math.max(rect.top, top));
  const shownWidth = Math.max(0, Math.min(rect.right, right) - Math.max(rect.left, left));
  return { block: CELL_HEIGHT - shownHeight, inline: CELL_WIDTH - shownWidth };
}

/** Whether the cell is what the browser hits at each of its four corners. Independent of `hidden()`'s arithmetic. */
function cornersHitCell(cell: HTMLElement) {
  const rect = cell.getBoundingClientRect();
  return [
    [rect.left + 1, rect.top + 1],
    [rect.right - 1, rect.top + 1],
    [rect.left + 1, rect.bottom - 1],
    [rect.right - 1, rect.bottom - 1],
  ].every(([x, y]) => document.elementFromPoint(x, y) === cell);
}

// Client-rendered only: this is a DOM helper, not a component, so there is no server render to hydrate.
describe('scrollIntoView', () => {
  for (const dir of ['ltr', 'rtl'] as const) {
    describe(`with insets, ${dir}`, () => {
      it('brings a cell out from under the sticky header', async () => {
        const { scroller, cell } = await grid(dir);
        place(scroller, cell, 1, PINNED + 20);
        expect(hidden(scroller, cell).block, 'precondition: cell is under the header').to.equal(CELL_HEIGHT);

        scrollIntoView(cell, scroller, 'both', 'auto', { top: HEADER, inlineStart: PINNED });

        expect(hidden(scroller, cell)).to.deep.equal({ block: 0, inline: 0 });
        expect(cornersHitCell(cell)).to.be.true;
      });

      it('brings a cell out from under the pinned columns', async () => {
        const { scroller, cell } = await grid(dir);
        place(scroller, cell, HEADER + 20, 0);
        expect(hidden(scroller, cell).inline, 'precondition: cell is under the pinned columns').to.equal(CELL_WIDTH);

        scrollIntoView(cell, scroller, 'both', 'auto', { top: HEADER, inlineStart: PINNED });

        expect(hidden(scroller, cell)).to.deep.equal({ block: 0, inline: 0 });
        expect(cornersHitCell(cell)).to.be.true;
      });

      it('brings a cell out from behind the scrollbars', async function () {
        const { scroller, cell } = await grid(dir);
        const scrollbarHeight = scroller.offsetHeight - scroller.clientHeight - 2 * scroller.clientTop;
        const scrollbarWidth = scroller.offsetWidth - scroller.clientWidth - 2 * scroller.clientTop;
        if (scrollbarHeight < 4 || scrollbarWidth < 4) {
          // Scrollbars that take no room cannot cover anything. Playwright launches headless Chromium with
          // --hide-scrollbars, and an engine may draw overlay ones. The border test below runs the same measurement
          // everywhere.
          this.skip();
        }

        // Half of each scrollbar's thickness over the cell's block-end and inline-end edges.
        place(
          scroller,
          cell,
          scroller.clientHeight - CELL_HEIGHT + scrollbarHeight / 2,
          scroller.clientWidth - CELL_WIDTH + scrollbarWidth / 2,
        );
        const before = hidden(scroller, cell);
        expect(before.block, 'precondition: cell is behind the horizontal scrollbar').to.be.greaterThan(0);
        expect(before.inline, 'precondition: cell is behind the vertical scrollbar').to.be.greaterThan(0);

        scrollIntoView(cell, scroller, 'both', 'auto', { top: HEADER, inlineStart: PINNED });

        expect(hidden(scroller, cell)).to.deep.equal({ block: 0, inline: 0 });
        expect(cornersHitCell(cell)).to.be.true;
      });

      it('brings a cell out from under the borders', async () => {
        const { scroller, cell } = await grid(dir);
        scroller.style.borderWidth = '12px';

        // Half of each 12px border over the cell's block-end and inline-end edges, where the scroller clips it.
        place(scroller, cell, scroller.clientHeight - CELL_HEIGHT + 6, scroller.clientWidth - CELL_WIDTH + 6);
        expect(hidden(scroller, cell), 'precondition: cell is clipped at both ends').to.deep.equal({
          block: 6,
          inline: 6,
        });

        scrollIntoView(cell, scroller, 'both', 'auto', { top: HEADER, inlineStart: PINNED });

        expect(hidden(scroller, cell)).to.deep.equal({ block: 0, inline: 0 });
        expect(cornersHitCell(cell)).to.be.true;
      });

      it('does not scroll a cell that is already clear', async () => {
        const { scroller, cell } = await grid(dir);
        place(scroller, cell, HEADER + 20, PINNED + 20);
        const { scrollTop, scrollLeft } = scroller;

        scrollIntoView(cell, scroller, 'both', 'auto', { top: HEADER, inlineStart: PINNED });

        expect([scroller.scrollTop, scroller.scrollLeft]).to.deep.equal([scrollTop, scrollLeft]);
      });

      it('moves only the axis it is given', async () => {
        const { scroller, cell } = await grid(dir);
        place(scroller, cell, 1, 0);
        const { scrollLeft } = scroller;

        scrollIntoView(cell, scroller, 'vertical', 'auto', { top: HEADER, inlineStart: PINNED });

        expect(hidden(scroller, cell)).to.deep.equal({ block: 0, inline: CELL_WIDTH });
        expect(scroller.scrollLeft).to.equal(scrollLeft);
      });

      it('keeps the start edge in view when the target is taller than the room', async () => {
        const { scroller, cell } = await grid(dir);
        cell.style.height = '400px';
        place(scroller, cell, HEADER + 100, PINNED + 20);

        scrollIntoView(cell, scroller, 'both', 'auto', { top: HEADER, inlineStart: PINNED });

        const header = scroller.querySelector('.header')!.getBoundingClientRect();
        expect(cell.getBoundingClientRect().top).to.equal(header.bottom);
      });

      it('keeps the inline start edge in view when the target is wider than the room', async () => {
        const { scroller, cell } = await grid(dir);
        cell.style.width = '600px';
        place(scroller, cell, HEADER + 20, PINNED + 100);

        scrollIntoView(cell, scroller, 'both', 'auto', { top: HEADER, inlineStart: PINNED });

        const pinned = scroller.querySelector('.pinned')!.getBoundingClientRect();
        const rect = cell.getBoundingClientRect();
        expect(dir === 'rtl' ? rect.right : rect.left).to.equal(dir === 'rtl' ? pinned.left : pinned.right);
      });
    });
  }

  it('without insets, keeps measuring the whole border box as before', async () => {
    const { scroller, cell } = await grid('ltr');
    place(scroller, cell, 1, PINNED + 20);
    const { scrollTop, scrollLeft } = scroller;

    // The cell lies inside the border box, so the helper has always treated it as in view.
    scrollIntoView(cell, scroller, 'both', 'auto');

    expect([scroller.scrollTop, scroller.scrollLeft]).to.deep.equal([scrollTop, scrollLeft]);
    expect(hidden(scroller, cell).block).to.equal(CELL_HEIGHT);
  });

  it('with empty insets, still keeps a target clear of the scrollbars', async function () {
    const { scroller, cell } = await grid('ltr');
    const scrollbarHeight = scroller.offsetHeight - scroller.clientHeight - 2 * scroller.clientTop;
    if (scrollbarHeight < 4) {
      // Overlay scrollbars take no room in the layout, so nothing can stop behind them.
      this.skip();
    }

    place(scroller, cell, scroller.clientHeight - CELL_HEIGHT + scrollbarHeight / 2, PINNED + 20);

    scrollIntoView(cell, scroller, 'vertical', 'auto', {});

    const box = clientBox(scroller);
    expect(cell.getBoundingClientRect().bottom).to.equal(box.bottom);
  });
});
