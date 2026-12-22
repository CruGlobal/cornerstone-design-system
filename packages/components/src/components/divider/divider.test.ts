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

        it('should fill a parent with a fixed height that is not a flex or grid container', async () => {
          const parent = await fixture<HTMLDivElement>(html`
            <div style="block-size: 80px;">
              <cs-divider orientation="vertical"></cs-divider>
            </div>
          `);
          const el = parent.querySelector('cs-divider')!;
          expect(el.getBoundingClientRect().height).to.equal(80);
        });

        it('should keep some height in a row with nothing else in it', async () => {
          const row = await fixture<HTMLDivElement>(html`
            <div style="display: flex; align-items: center;">
              <cs-divider orientation="vertical"></cs-divider>
            </div>
          `);
          const el = row.querySelector('cs-divider')!;
          expect(el.getBoundingClientRect().height).to.be.greaterThan(0);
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
