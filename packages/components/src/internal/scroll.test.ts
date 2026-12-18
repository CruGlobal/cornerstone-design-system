import { expect, fixture } from '@open-wc/testing';
import { html, nothing } from 'lit';
import { scrollIntoView } from './scroll.js';

// The data-grid spike's measurements: a 43px cell fully hidden under a 44px sticky header, and a 176px
// cell under 177px of pinned columns.
const HEADER = 44;
const PINNED = 177;
const CELL_HEIGHT = 43;
const CELL_WIDTH = 176;
const CONTENT = 2000;
const FOOTER = 50;
const TRAILING = 120;
const ALL_INSETS = { top: HEADER, bottom: FOOTER, inlineStart: PINNED, inlineEnd: TRAILING };

/**
 * A scroller shaped like a data grid: a sticky header row with a header cell and a pinned corner, sticky pinned columns
 * at the inline start with a pinned cell, and one body cell. `ends` adds a sticky footer and trailing pinned columns.
 */
async function grid(dir: 'ltr' | 'rtl', { ends = false } = {}) {
  const trailing = ends ? TRAILING : 0;
  const scroller = await fixture<HTMLDivElement>(html`
    <div
      dir=${dir}
      class="scroll-test"
      style="width: ${ends ? 600 : 400}px; height: 300px; overflow: auto; border: 3px solid black"
    >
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
      >
        <div
          class="header-cell"
          style="position: absolute; inset-inline-start: ${PINNED + 600}px;
            width: ${CELL_WIDTH}px; height: ${HEADER}px; background: white"
        ></div>
        <div
          class="corner"
          style="position: sticky; inset-inline-start: 0; z-index: 1; width: ${PINNED}px; height: ${HEADER}px;
            background: white"
        ></div>
      </div>
      <div style="display: flex; width: ${CONTENT}px; height: ${CONTENT}px">
        <div
          class="pinned"
          style="position: sticky; inset-inline-start: 0; z-index: 1; flex: none; width: ${PINNED}px;
            background: silver"
        >
          <div
            class="pinned-cell"
            style="position: absolute; inset-block-start: 600px; inset-inline-start: 0;
              width: ${PINNED}px; height: ${CELL_HEIGHT}px; background: white"
          ></div>
        </div>
        <div style="position: relative; flex: none; width: ${CONTENT - PINNED - trailing}px">
          <div
            class="cell"
            style="position: absolute; inset-block-start: 600px; inset-inline-start: 600px;
              width: ${CELL_WIDTH}px; height: ${CELL_HEIGHT}px; background: white"
          ></div>
        </div>
        ${
          ends
            ? html`<div
                class="trailing"
                style="position: sticky; inset-inline-end: 0; z-index: 1; flex: none; width: ${TRAILING}px;
                background: silver"
              ></div>`
            : nothing
        }
      </div>
      ${
        ends
          ? html`<div
              class="footer"
              style="position: sticky; bottom: 0; z-index: 2; width: ${CONTENT}px; height: ${FOOTER}px;
              background: gray"
            ></div>`
          : nothing
      }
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

/** The viewport rect of one of the grid's parts, or `undefined` when this grid has none. */
function part(scroller: HTMLElement, name: string) {
  return scroller.querySelector(`.${name}`)?.getBoundingClientRect();
}

/** Pixels of the cell's height and width that the sticky edges, a scrollbar or the clip covers. */
function hidden(scroller: HTMLElement, cell: HTMLElement) {
  const box = clientBox(scroller);
  const rtl = getComputedStyle(scroller).direction === 'rtl';
  const pinned = part(scroller, 'pinned')!;
  const trailing = part(scroller, 'trailing');
  const rect = cell.getBoundingClientRect();
  const top = Math.max(box.top, part(scroller, 'header')!.bottom);
  const bottom = Math.min(box.bottom, part(scroller, 'footer')?.top ?? Infinity);
  const left = Math.max(box.left, rtl ? (trailing?.right ?? -Infinity) : pinned.right);
  const right = Math.min(box.right, rtl ? pinned.left : (trailing?.left ?? Infinity));
  const shownHeight = Math.max(0, Math.min(rect.bottom, bottom) - Math.max(rect.top, top));
  const shownWidth = Math.max(0, Math.min(rect.right, right) - Math.max(rect.left, left));
  return { block: rect.height - shownHeight, inline: rect.width - shownWidth };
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

      it('brings a cell out from under a sticky footer', async () => {
        const { scroller, cell } = await grid(dir, { ends: true });
        place(scroller, cell, scroller.clientHeight - CELL_HEIGHT, PINNED + 20);
        expect(hidden(scroller, cell).block, 'precondition: cell is under the footer').to.equal(CELL_HEIGHT);

        scrollIntoView(cell, scroller, 'both', 'auto', ALL_INSETS);

        expect(hidden(scroller, cell)).to.deep.equal({ block: 0, inline: 0 });
        expect(cell.getBoundingClientRect().bottom).to.equal(part(scroller, 'footer')!.top);
        expect(cornersHitCell(cell)).to.be.true;
      });

      it('brings a cell out from under trailing pinned columns', async () => {
        const { scroller, cell } = await grid(dir, { ends: true });
        place(scroller, cell, HEADER + 20, scroller.clientWidth - CELL_WIDTH);
        expect(hidden(scroller, cell).inline, 'precondition: cell is under the trailing columns').to.equal(TRAILING);

        scrollIntoView(cell, scroller, 'both', 'auto', ALL_INSETS);

        const trailing = part(scroller, 'trailing')!;
        const rect = cell.getBoundingClientRect();
        expect(hidden(scroller, cell)).to.deep.equal({ block: 0, inline: 0 });
        expect(dir === 'rtl' ? rect.left : rect.right).to.equal(dir === 'rtl' ? trailing.right : trailing.left);
        expect(cornersHitCell(cell)).to.be.true;
      });

      it('keeps the rows still for a header cell, and still clears the pinned columns', async () => {
        const { scroller } = await grid(dir);
        const headerCell = scroller.querySelector<HTMLElement>('.header-cell')!;
        scroller.scrollBy({ top: 500, behavior: 'auto' });
        place(scroller, headerCell, 0, 0);
        const { scrollTop } = scroller;
        expect(cornersHitCell(headerCell), 'precondition: header cell is under the corner').to.be.false;

        scrollIntoView(headerCell, scroller, 'both', 'auto', { top: HEADER, inlineStart: PINNED });

        expect(scroller.scrollTop).to.equal(scrollTop);
        expect(cornersHitCell(headerCell)).to.be.true;
      });

      it('keeps the columns still for a pinned cell, and still clears the header', async () => {
        const { scroller } = await grid(dir);
        const pinnedCell = scroller.querySelector<HTMLElement>('.pinned-cell')!;
        scroller.scrollBy({ left: dir === 'rtl' ? -300 : 300, behavior: 'auto' });
        place(scroller, pinnedCell, 1, 0);
        const { scrollLeft } = scroller;
        expect(cornersHitCell(pinnedCell), 'precondition: pinned cell is under the header').to.be.false;

        scrollIntoView(pinnedCell, scroller, 'both', 'auto', { top: HEADER, inlineStart: PINNED });

        expect(scroller.scrollLeft).to.equal(scrollLeft);
        expect(cornersHitCell(pinnedCell)).to.be.true;
      });

      it('does not scroll at all for the pinned corner cell', async () => {
        const { scroller } = await grid(dir);
        const corner = scroller.querySelector<HTMLElement>('.corner')!;
        scroller.scrollBy({ top: 500, left: dir === 'rtl' ? -300 : 300, behavior: 'auto' });
        const { scrollTop, scrollLeft } = scroller;

        scrollIntoView(corner, scroller, 'both', 'auto', { top: HEADER, inlineStart: PINNED });

        expect([scroller.scrollTop, scroller.scrollLeft]).to.deep.equal([scrollTop, scrollLeft]);
        expect(cornersHitCell(corner)).to.be.true;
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
