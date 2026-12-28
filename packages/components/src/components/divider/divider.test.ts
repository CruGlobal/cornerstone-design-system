import { elementUpdated, expect } from '@open-wc/testing';
import { html } from 'lit';
import { fixtures } from '../../internal/test/fixture.js';
import type CsDivider from './divider.js';

describe('<cs-divider>', () => {
  for (const fixture of fixtures) {
    describe(`with "${fixture.type}" rendering`, () => {
      describe('accessibility', () => {
        it('should pass accessibility tests', async () => {
          const el = await fixture<CsDivider>(html`<cs-divider></cs-divider>`);
          await expect(el).to.be.accessible();
        });

        it('should have role="separator"', async () => {
          const el = await fixture<CsDivider>(html`<cs-divider></cs-divider>`);
          expect(el.getAttribute('role')).to.equal('separator');
        });

        it('should set aria-orientation to match orientation', async () => {
          const el = await fixture<CsDivider>(html`<cs-divider></cs-divider>`);
          expect(el.getAttribute('aria-orientation')).to.equal('horizontal');
        });
      });

      describe('vertical sizing', () => {
        it('should fill a row whose height comes from its content', async () => {
          const row = await fixture<HTMLDivElement>(html`
            <div style="display: flex; align-items: center;">
              <div style="block-size: 120px;">Tall</div>
              <cs-divider orientation="vertical"></cs-divider>
              <div>Short</div>
            </div>
          `);
          const el = row.querySelector('cs-divider')!;
          expect(el.getBoundingClientRect().height).to.equal(120);
        });

        it('should fill a row whose height comes from its content in a grid', async () => {
          const row = await fixture<HTMLDivElement>(html`
            <div style="display: grid; grid-template-columns: auto auto auto; align-items: center;">
              <div style="block-size: 120px;">Tall</div>
              <cs-divider orientation="vertical"></cs-divider>
              <div>Short</div>
            </div>
          `);
          const el = row.querySelector('cs-divider')!;
          expect(el.getBoundingClientRect().height).to.equal(120);
        });

        it('should fill a row that has a fixed height', async () => {
          const row = await fixture<HTMLDivElement>(html`
            <div style="display: flex; align-items: center; block-size: 80px;">
              <div>Before</div>
              <cs-divider orientation="vertical"></cs-divider>
              <div>After</div>
            </div>
          `);
          const el = row.querySelector('cs-divider')!;
          expect(el.getBoundingClientRect().height).to.equal(80);
        });

        it('should keep a height the author sets, in a row with a fixed height', async () => {
          const row = await fixture<HTMLDivElement>(html`
            <div style="display: flex; align-items: center; block-size: 80px;">
              <cs-divider orientation="vertical" style="block-size: 24px;"></cs-divider>
            </div>
          `);
          const el = row.querySelector('cs-divider')!;
          expect(el.getBoundingClientRect().height).to.equal(24);
        });

        it('should keep a height the author sets, in a row whose height comes from its content', async () => {
          const row = await fixture<HTMLDivElement>(html`
            <div style="display: flex; align-items: center;">
              <div style="block-size: 120px;">Tall</div>
              <cs-divider orientation="vertical" style="block-size: 40px;"></cs-divider>
            </div>
          `);
          const el = row.querySelector('cs-divider')!;
          expect(el.getBoundingClientRect().height).to.equal(40);
        });

        it('should stay inside the row when it has block margins', async () => {
          const row = await fixture<HTMLDivElement>(html`
            <div style="display: flex; align-items: center; block-size: 80px;">
              <cs-divider orientation="vertical" style="margin-block: 8px;"></cs-divider>
            </div>
          `);
          const el = row.querySelector('cs-divider')!;
          const rowBox = row.getBoundingClientRect();
          const box = el.getBoundingClientRect();
          expect(box.height).to.equal(64);
          expect(box.bottom).to.equal(rowBox.bottom - 8);
        });

        it('should sit at the top of a centered row when it has its own height', async () => {
          const row = await fixture<HTMLDivElement>(html`
            <div style="display: flex; align-items: center;">
              <div style="block-size: 120px;">Tall</div>
              <cs-divider orientation="vertical" style="block-size: 40px;"></cs-divider>
            </div>
          `);
          const el = row.querySelector('cs-divider')!;
          expect(el.getBoundingClientRect().top).to.equal(row.getBoundingClientRect().top);
        });

        it('should let the author center a divider that has its own height', async () => {
          const row = await fixture<HTMLDivElement>(html`
            <div style="display: flex; align-items: center;">
              <div style="block-size: 120px;">Tall</div>
              <cs-divider orientation="vertical" style="block-size: 40px; align-self: center;"></cs-divider>
            </div>
          `);
          const el = row.querySelector('cs-divider')!;
          expect(el.getBoundingClientRect().top).to.equal(row.getBoundingClientRect().top + 40);
        });

        it('should be one line tall in a column with a fixed height', async () => {
          const column = await fixture<HTMLDivElement>(html`
            <div style="display: flex; flex-direction: column; block-size: 300px;">
              <div style="block-size: 40px; flex: none;">Before</div>
              <cs-divider orientation="vertical" style="line-height: 24px;"></cs-divider>
              <div style="block-size: 40px; flex: none;">After</div>
            </div>
          `);
          const el = column.querySelector('cs-divider')!;
          expect(el.getBoundingClientRect().height).to.equal(24);
        });

        it('should fill the space between its siblings in a column when the author adds flex: 1', async () => {
          const column = await fixture<HTMLDivElement>(html`
            <div style="display: flex; flex-direction: column; block-size: 300px;">
              <div style="block-size: 40px; flex: none;">Before</div>
              <cs-divider orientation="vertical" style="flex: 1;"></cs-divider>
              <div style="block-size: 40px; flex: none;">After</div>
            </div>
          `);
          const el = column.querySelector('cs-divider')!;
          expect(el.getBoundingClientRect().height).to.equal(220);
        });

        it('should span a centered column, with its line on the starting edge', async () => {
          const column = await fixture<HTMLDivElement>(html`
            <div style="display: flex; flex-direction: column; align-items: center; inline-size: 200px;">
              <cs-divider
                orientation="vertical"
                style="--cs-divider-spacing: 0px; --cs-divider-width: 2px;"
              ></cs-divider>
            </div>
          `);
          const el = column.querySelector('cs-divider')!;
          expect(el.getBoundingClientRect().left).to.equal(column.getBoundingClientRect().left);
          expect(el.getBoundingClientRect().width).to.equal(200);
          expect(getComputedStyle(el).borderInlineStartWidth).to.equal('2px');
          expect(getComputedStyle(el).borderInlineEndWidth).to.equal('0px');
        });

        it('should let the author center its line in a centered column', async () => {
          const column = await fixture<HTMLDivElement>(html`
            <div style="display: flex; flex-direction: column; align-items: center; inline-size: 200px;">
              <cs-divider
                orientation="vertical"
                style="--cs-divider-spacing: 0px; --cs-divider-width: 2px; align-self: center;"
              ></cs-divider>
            </div>
          `);
          const el = column.querySelector('cs-divider')!;
          expect(el.getBoundingClientRect().width).to.equal(2);
          expect(el.getBoundingClientRect().left).to.equal(column.getBoundingClientRect().left + 99);
        });

        it('should fill its own line in a row that wraps, not the whole row', async () => {
          const row = await fixture<HTMLDivElement>(html`
            <div
              style="display: flex; flex-wrap: wrap; align-items: center; align-content: flex-start; inline-size: 100px; block-size: 200px;"
            >
              <div style="inline-size: 100px; block-size: 20px;">First line</div>
              <cs-divider orientation="vertical" style="--cs-divider-spacing: 0px;"></cs-divider>
              <div style="block-size: 60px;">Second</div>
            </div>
          `);
          const el = row.querySelector('cs-divider')!;
          expect(el.getBoundingClientRect().height).to.equal(60);
        });

        it('should be one line tall in a block parent that has a set height', async () => {
          const parent = await fixture<HTMLDivElement>(html`
            <div style="block-size: 80px;">
              <cs-divider orientation="vertical" style="line-height: 24px;"></cs-divider>
            </div>
          `);
          const el = parent.querySelector('cs-divider')!;
          expect(el.getBoundingClientRect().height).to.equal(24);
        });

        it('should be one line tall in a row with nothing else in it', async () => {
          const row = await fixture<HTMLDivElement>(html`
            <div style="display: flex; align-items: center;">
              <cs-divider orientation="vertical" style="line-height: 24px;"></cs-divider>
            </div>
          `);
          const el = row.querySelector('cs-divider')!;
          expect(el.getBoundingClientRect().height).to.equal(24);
        });

        it('should let the author lower the one-line floor', async () => {
          const row = await fixture<HTMLDivElement>(html`
            <div style="display: flex; align-items: center;">
              <div style="block-size: 8px;"></div>
              <cs-divider orientation="vertical" style="min-block-size: 0;"></cs-divider>
            </div>
          `);
          const el = row.querySelector('cs-divider')!;
          expect(el.getBoundingClientRect().height).to.equal(8);
        });
      });

      describe('properties', () => {
        it('should default orientation to "horizontal"', async () => {
          const el = await fixture<CsDivider>(html`<cs-divider></cs-divider>`);
          expect(el.orientation).to.equal('horizontal');
          expect(el.getAttribute('orientation')).to.equal('horizontal');
        });

        it('should reflect orientation to an attribute', async () => {
          const el = await fixture<CsDivider>(html`<cs-divider orientation="vertical"></cs-divider>`);
          expect(el.orientation).to.equal('vertical');
          expect(el.getAttribute('orientation')).to.equal('vertical');
        });

        it('should update aria-orientation when orientation changes', async () => {
          const el = await fixture<CsDivider>(html`<cs-divider></cs-divider>`);
          el.orientation = 'vertical';
          await elementUpdated(el);
          expect(el.getAttribute('aria-orientation')).to.equal('vertical');
        });
      });
    });
  }
});
