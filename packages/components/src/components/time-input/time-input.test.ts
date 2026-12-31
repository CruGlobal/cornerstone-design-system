import { aTimeout, expect, fixture, html, oneEvent, waitUntil } from '@open-wc/testing';
import { emulateMedia, sendKeys } from '@web/test-runner-commands';
import sinon from 'sinon';
import { expectAnimationDuration, expectNoMotion } from '../../internal/test/expect-animation-duration.js';
import { finishAnimations, settleAnimations } from '../../internal/test/finish-animations.js';
import { fixtures } from '../../internal/test/fixture.js';
import { runFormControlBaseTests } from '../../internal/test/form-control-base-tests.js';
import { serialize } from '../../utilities/form.js';
import type CsDialog from '../dialog/dialog.js';
import type CsPopup from '../popup/popup.js';
import type CsTimeInput from './time-input.js';

function waitForEvent(el: EventTarget, eventName: string): Promise<void> {
  return new Promise((resolve) => {
    el.addEventListener(eventName, () => resolve(), { once: true });
  });
}

function getSegments(el: CsTimeInput): HTMLElement[] {
  return Array.from(el.shadowRoot!.querySelectorAll<HTMLElement>('[data-segment]'));
}

function getSegment(el: CsTimeInput, field: 'hour' | 'minute' | 'second' | 'dayPeriod'): HTMLElement {
  return el.shadowRoot!.querySelector<HTMLElement>(`[data-segment="${field}"]`)!;
}

function type(segment: HTMLElement, key: string, modifiers: { altKey?: boolean } = {}) {
  segment.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, composed: true, ...modifiers }));
}

describe('<cs-time-input>', () => {
  runFormControlBaseTests({ tagName: 'cs-time-input', formValue: { dirtyValue: '10:30' } });

  describe('accessibility', () => {
    it('is accessible with a label and value', async () => {
      const el = await fixture<CsTimeInput>(
        html`<cs-time-input label="Start" value="09:30" lang="en-GB"></cs-time-input>`,
      );
      await el.updateComplete;
      await expect(el).to.be.accessible();
    });
  });

  describe('basic rendering', () => {
    it('renders with default attributes', async () => {
      const el = await fixture<CsTimeInput>(html`<cs-time-input></cs-time-input>`);
      expect(el).to.exist;
      expect(el.value).to.equal('');
      expect(el.open).to.equal(false);
      expect(el.step).to.equal(60);
    });

    it('hydrates value from the attribute', async () => {
      const el = await fixture<CsTimeInput>(html`<cs-time-input value="14:30" lang="en-GB"></cs-time-input>`);
      await el.updateComplete;
      expect(el.value).to.equal('14:30');
      expect(el.defaultValue).to.equal('14:30');
    });

    it('exposes valueAsDate', async () => {
      const el = await fixture<CsTimeInput>(html`<cs-time-input value="14:30" lang="en-GB"></cs-time-input>`);
      await el.updateComplete;
      const d = el.valueAsDate!;
      expect(d.getHours()).to.equal(14);
      expect(d.getMinutes()).to.equal(30);
    });

    it('exposes valueAsNumber (ms since midnight)', async () => {
      const el = await fixture<CsTimeInput>(html`<cs-time-input value="01:00" lang="en-GB"></cs-time-input>`);
      await el.updateComplete;
      expect(el.valueAsNumber).to.equal(3_600_000);
    });

    it('reflects the initial value in valueAsDate before any interaction', async () => {
      const el = await fixture<CsTimeInput>(html`<cs-time-input value="09:30" lang="en-GB"></cs-time-input>`);
      await el.updateComplete;
      // Read through the public getter, which must honor the defaultValue fallback (valueHasChanged === false).
      const d = el.valueAsDate;
      expect(d).to.not.equal(null);
      expect(d!.getHours()).to.equal(9);
      expect(d!.getMinutes()).to.equal(30);
    });

    it('returns null from valueAsDate after the value is cleared', async () => {
      const el = await fixture<CsTimeInput>(html`<cs-time-input value="09:30" lang="en-GB"></cs-time-input>`);
      await el.updateComplete;
      el.value = null;
      await el.updateComplete;
      expect(el.value).to.equal('');
      expect(el.valueAsDate).to.equal(null);
      expect(Number.isNaN(el.valueAsNumber)).to.equal(true);
    });
  });

  describe('segmented input structure', () => {
    it('renders 2 segments by default (hour, minute) in 24-hour locale', async () => {
      const el = await fixture<CsTimeInput>(html`<cs-time-input lang="en-GB"></cs-time-input>`);
      const segments = getSegments(el);
      const fields = segments.map((s) => s.dataset.segment);
      expect(fields).to.deep.equal(['hour', 'minute']);
    });

    it('renders 3 segments in 12-hour locale (hour, minute, dayPeriod)', async () => {
      const el = await fixture<CsTimeInput>(html`<cs-time-input lang="en-US"></cs-time-input>`);
      const segments = getSegments(el);
      const fields = segments.map((s) => s.dataset.segment);
      expect(fields).to.include.members(['hour', 'minute', 'dayPeriod']);
    });

    it('adds a seconds segment when step is sub-minute', async () => {
      const el = await fixture<CsTimeInput>(html`<cs-time-input lang="en-GB" step="1"></cs-time-input>`);
      await el.updateComplete;
      const fields = getSegments(el).map((s) => s.dataset.segment);
      expect(fields).to.include('second');
    });

    it('hides the seconds segment when step is a whole-minute multiple', async () => {
      const el = await fixture<CsTimeInput>(html`<cs-time-input lang="en-GB" step="300"></cs-time-input>`);
      await el.updateComplete;
      const fields = getSegments(el).map((s) => s.dataset.segment);
      expect(fields).to.not.include('second');
    });

    it('forces 24-hour layout when hour-format=24', async () => {
      const el = await fixture<CsTimeInput>(html`<cs-time-input lang="en-US" hour-format="24"></cs-time-input>`);
      await el.updateComplete;
      const fields = getSegments(el).map((s) => s.dataset.segment);
      expect(fields).to.not.include('dayPeriod');
    });

    it('forces 12-hour layout when hour-format=12', async () => {
      const el = await fixture<CsTimeInput>(html`<cs-time-input lang="en-GB" hour-format="12"></cs-time-input>`);
      await el.updateComplete;
      const fields = getSegments(el).map((s) => s.dataset.segment);
      expect(fields).to.include('dayPeriod');
    });
  });

  describe('roving tabindex', () => {
    it('exactly one segment has tabIndex=0 after focusing', async () => {
      const el = await fixture<CsTimeInput>(html`<cs-time-input lang="en-GB"></cs-time-input>`);
      const minute = getSegment(el, 'minute');
      minute.focus();
      const segments = getSegments(el);
      const tabbables = segments.filter((s) => s.tabIndex === 0);
      expect(tabbables).to.have.length(1);
      expect(tabbables[0]).to.equal(minute);
    });
  });

  describe('keyboard typing', () => {
    it('types digits and commits a complete time', async () => {
      const el = await fixture<CsTimeInput>(html`<cs-time-input lang="en-GB"></cs-time-input>`);
      const hour = getSegment(el, 'hour');
      hour.focus();
      type(hour, '0');
      type(hour, '9');
      type(getSegment(el, 'minute'), '3');
      type(getSegment(el, 'minute'), '0');
      await el.updateComplete;
      expect(el.value).to.equal('09:30');
    });

    it('auto-advances after a hour digit that cannot start a 2-digit value (24-hour)', async () => {
      const el = await fixture<CsTimeInput>(html`<cs-time-input lang="en-GB"></cs-time-input>`);
      const hour = getSegment(el, 'hour');
      hour.focus();
      type(hour, '3');
      // 3 cannot start a valid 2-digit 24-hour (max 23), so it commits + advances.
      await el.updateComplete;
      expect(el.shadowRoot!.activeElement).to.equal(getSegment(el, 'minute'));
    });

    it('replaces buffer on overflow: hour 2 then 5 → 5', async () => {
      const el = await fixture<CsTimeInput>(html`<cs-time-input lang="en-GB"></cs-time-input>`);
      const hour = getSegment(el, 'hour');
      hour.focus();
      type(hour, '2');
      type(hour, '5');
      await el.updateComplete;
      // Hour is now 5 (the 25 overflowed and replaced with 5). Minute still empty.
      // The wire value is still empty until minute is set.
      type(getSegment(el, 'minute'), '0');
      type(getSegment(el, 'minute'), '0');
      await el.updateComplete;
      expect(el.value).to.equal('05:00');
    });
  });

  describe('AM/PM segment', () => {
    it('toggles dayPeriod via "p" key', async () => {
      const el = await fixture<CsTimeInput>(html`<cs-time-input lang="en-US" value="09:00"></cs-time-input>`);
      await el.updateComplete;
      const dp = getSegment(el, 'dayPeriod');
      dp.focus();
      type(dp, 'p');
      await el.updateComplete;
      expect(el.value).to.equal('21:00');
    });

    it('toggles dayPeriod via "a" key', async () => {
      const el = await fixture<CsTimeInput>(html`<cs-time-input lang="en-US" value="21:00"></cs-time-input>`);
      await el.updateComplete;
      const dp = getSegment(el, 'dayPeriod');
      dp.focus();
      type(dp, 'a');
      await el.updateComplete;
      expect(el.value).to.equal('09:00');
    });

    it('toggles dayPeriod via ArrowUp / ArrowDown', async () => {
      const el = await fixture<CsTimeInput>(html`<cs-time-input lang="en-US" value="09:00"></cs-time-input>`);
      await el.updateComplete;
      const dp = getSegment(el, 'dayPeriod');
      dp.focus();
      type(dp, 'ArrowDown');
      await el.updateComplete;
      expect(el.value).to.equal('21:00');
    });
  });

  describe('Arrow stepping', () => {
    it('hour wraps within bounds with no carry into minutes', async () => {
      const el = await fixture<CsTimeInput>(html`<cs-time-input lang="en-GB" value="23:30"></cs-time-input>`);
      await el.updateComplete;
      const hour = getSegment(el, 'hour');
      hour.focus();
      type(hour, 'ArrowUp');
      await el.updateComplete;
      expect(el.value).to.equal('00:30');
    });

    it('minute wraps without carrying into hour', async () => {
      const el = await fixture<CsTimeInput>(html`<cs-time-input lang="en-GB" value="10:59"></cs-time-input>`);
      await el.updateComplete;
      const minute = getSegment(el, 'minute');
      minute.focus();
      type(minute, 'ArrowUp');
      await el.updateComplete;
      expect(el.value).to.equal('10:00');
    });

    it('hour 12 → 1 in 12-hour mode without toggling AM/PM', async () => {
      const el = await fixture<CsTimeInput>(html`<cs-time-input lang="en-US" value="12:00"></cs-time-input>`);
      await el.updateComplete;
      // 12:00 in en-US 12-hour mode → 12 PM
      const hour = getSegment(el, 'hour');
      hour.focus();
      type(hour, 'ArrowUp');
      await el.updateComplete;
      // 12 PM + 1 hour (stepping the *hour* segment) wraps to 1 PM, NOT 1 AM (no period toggle).
      expect(el.value).to.equal('13:00');
    });
  });

  describe('separator keys', () => {
    it('colon advances to the next segment and flushes any buffered digit', async () => {
      const el = await fixture<CsTimeInput>(html`<cs-time-input lang="en-GB"></cs-time-input>`);
      const hour = getSegment(el, 'hour');
      hour.focus();
      type(hour, '1');
      type(hour, ':');
      await el.updateComplete;
      expect(el.shadowRoot!.activeElement).to.equal(getSegment(el, 'minute'));
    });
  });

  describe('clear button', () => {
    it('clears the value and refocuses the first segment', async () => {
      const el = await fixture<CsTimeInput>(
        html`<cs-time-input lang="en-GB" value="10:00" with-clear></cs-time-input>`,
      );
      await el.updateComplete;
      const clearButton = el.shadowRoot!.querySelector<HTMLButtonElement>('.clear-button')!;
      clearButton.click();
      await el.updateComplete;
      expect(el.value).to.equal('');
    });
  });

  describe('popup', () => {
    it('opens when the expand button is clicked', async () => {
      const el = await fixture<CsTimeInput>(html`<cs-time-input lang="en-GB"></cs-time-input>`);
      const expandButton = el.shadowRoot!.querySelector<HTMLButtonElement>('.expand-button')!;
      expandButton.click();
      await waitForEvent(el, 'cs-after-show');
      expect(el.open).to.equal(true);
    });

    it('closes via Alt+ArrowUp', async () => {
      const el = await fixture<CsTimeInput>(html`<cs-time-input lang="en-GB"></cs-time-input>`);
      el.show();
      await waitForEvent(el, 'cs-after-show');
      const hour = getSegment(el, 'hour');
      hour.focus();
      type(hour, 'ArrowUp', { altKey: true });
      await waitForEvent(el, 'cs-after-hide');
      expect(el.open).to.equal(false);
    });

    it('opens via Alt+ArrowDown', async () => {
      const el = await fixture<CsTimeInput>(html`<cs-time-input lang="en-GB"></cs-time-input>`);
      const hour = getSegment(el, 'hour');
      hour.focus();
      // Focus on a segment already auto-opened the popup; close it first to test Alt+Down explicitly.
      if (el.open) {
        el.hide();
        await waitForEvent(el, 'cs-after-hide');
      }
      type(hour, 'ArrowDown', { altKey: true });
      await waitForEvent(el, 'cs-after-show');
      expect(el.open).to.equal(true);
    });

    // Client-only, like the rest of this file: the popup animates after the user opens it, long after hydration.
    // The animation runs on the popup's own part, so a value set on the time input has to reach through the popup.
    it('animates its popup for --cs-show-duration and --cs-hide-duration set on it', async () => {
      const el = await fixture<CsTimeInput>(
        html`<cs-time-input lang="en-GB" style="--cs-show-duration: 120ms; --cs-hide-duration: 80ms"></cs-time-input>`,
      );
      const popup = el.shadowRoot!.querySelector<CsPopup>('.time-input-popup')!.popup;

      const shown = waitForEvent(el, 'cs-after-show');
      el.show();
      await expectAnimationDuration(popup, '--cs-show-duration');
      await shown;

      const hidden = waitForEvent(el, 'cs-after-hide');
      el.hide();
      await expectAnimationDuration(popup, '--cs-hide-duration');
      await hidden;
    });

    // Client-only, as above. Reduced motion must win over a duration set on the input or the page.
    it('opens and closes its popup without motion when the user prefers reduced motion', async () => {
      const el = await fixture<CsTimeInput>(
        html`<cs-time-input lang="en-GB" style="--cs-show-duration: 400ms; --cs-hide-duration: 400ms"></cs-time-input>`,
      );
      const popup = el.shadowRoot!.querySelector<CsPopup>('.time-input-popup')!.popup;
      await emulateMedia({ reducedMotion: 'reduce' });
      try {
        const shown = waitForEvent(el, 'cs-after-show');
        el.show();
        await expectNoMotion(popup, 'show');
        await shown;

        const hidden = waitForEvent(el, 'cs-after-hide');
        el.hide();
        await expectNoMotion(popup, 'hide');
        await hidden;
      } finally {
        await emulateMedia({ reducedMotion: 'no-preference' });
      }
    });

    describe('rapid toggling', () => {
      it('keeps the popup active when reopened during the hide animation', async () => {
        const el = await fixture<CsTimeInput>(
          html`<cs-time-input
            lang="en-GB"
            style="--cs-show-duration: 100ms; --cs-hide-duration: 100ms"
          ></cs-time-input>`,
        );
        const popup = el.shadowRoot!.querySelector<CsPopup>('.time-input-popup')!;
        const afterHideHandler = sinon.spy();
        await el.show();
        el.addEventListener('cs-after-hide', afterHideHandler);

        // Start closing, then reopen before the hide animation ends.
        el.open = false;
        await el.updateComplete;
        const afterShow = oneEvent(el, 'cs-after-show');
        el.open = true;
        await afterShow;
        // Give the abandoned hide time to finish its animation.
        await aTimeout(150);

        expect(el.open).to.be.true;
        expect(popup.active).to.be.true;
        expect(afterHideHandler.callCount).to.equal(0);
      });

      it('keeps the popup inactive when closed during the show animation', async () => {
        const el = await fixture<CsTimeInput>(
          html`<cs-time-input
            lang="en-GB"
            style="--cs-show-duration: 100ms; --cs-hide-duration: 100ms"
          ></cs-time-input>`,
        );
        const popup = el.shadowRoot!.querySelector<CsPopup>('.time-input-popup')!;
        const afterShowHandler = sinon.spy();
        el.addEventListener('cs-after-show', afterShowHandler);

        // Start opening, then close before the show animation ends.
        el.open = true;
        await el.updateComplete;
        const afterHide = oneEvent(el, 'cs-after-hide');
        el.open = false;
        await afterHide;
        // Give the abandoned show time to finish its animation.
        await aTimeout(150);

        expect(el.open).to.be.false;
        expect(popup.active).to.be.false;
        expect(afterShowHandler.callCount).to.equal(0);
      });

      it('does not move focus into the columns on a later open after a pointer open was closed mid-animation', async () => {
        const el = await fixture<CsTimeInput>(
          html`<cs-time-input
            lang="en-GB"
            style="--cs-show-duration: 100ms; --cs-hide-duration: 100ms"
          ></cs-time-input>`,
        );
        const expandButton = el.shadowRoot!.querySelector<HTMLButtonElement>('.expand-button')!;

        // A pointer open asks for focus to move into the columns once shown; close it before that happens.
        expandButton.click();
        await el.updateComplete;
        const afterHide = oneEvent(el, 'cs-after-hide');
        el.open = false;
        await afterHide;
        await aTimeout(150);

        // A programmatic open did not ask for that focus move, so it must not inherit it.
        await el.show();
        const active = el.shadowRoot!.activeElement;
        expect(active?.classList.contains('column')).to.not.be.true;
      });
    });

    it('renders one column per segment', async () => {
      const el = await fixture<CsTimeInput>(html`<cs-time-input lang="en-US"></cs-time-input>`);
      el.show();
      await waitForEvent(el, 'cs-after-show');
      const columns = el.shadowRoot!.querySelectorAll<HTMLElement>('.column');
      expect(columns).to.have.length(3); // hour, minute, dayPeriod
    });

    it('clicking a column item commits its value', async () => {
      const el = await fixture<CsTimeInput>(html`<cs-time-input lang="en-GB"></cs-time-input>`);
      el.show();
      await waitForEvent(el, 'cs-after-show');
      const hourColumn = el.shadowRoot!.querySelector<HTMLElement>('[data-field="hour"]')!;
      const item = hourColumn.querySelector<HTMLElement>('[data-value="15"]')!;
      item.click();
      await el.updateComplete;
      // Minute is still null so wire value is still empty.
      const minuteColumn = el.shadowRoot!.querySelector<HTMLElement>('[data-field="minute"]')!;
      const minuteItem = minuteColumn.querySelector<HTMLElement>('[data-value="45"]')!;
      minuteItem.click();
      await el.updateComplete;
      expect(el.value).to.equal('15:45');
    });

    it('minute column reflects the step attribute (step=300 → 5-minute strides)', async () => {
      const el = await fixture<CsTimeInput>(html`<cs-time-input lang="en-GB" step="300"></cs-time-input>`);
      await el.updateComplete;
      el.show();
      await waitForEvent(el, 'cs-after-show');
      const minuteColumn = el.shadowRoot!.querySelector<HTMLElement>('[data-field="minute"]')!;
      const items = Array.from(minuteColumn.querySelectorAll<HTMLElement>('.column-item')).map((it) =>
        Number(it.dataset.value),
      );
      expect(items).to.deep.equal([0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55]);
    });
  });

  describe('Now button', () => {
    it('renders only when with-now is set', async () => {
      const noNow = await fixture<CsTimeInput>(html`<cs-time-input lang="en-GB"></cs-time-input>`);
      noNow.show();
      await waitForEvent(noNow, 'cs-after-show');
      expect(noNow.shadowRoot!.querySelector('.now-button')).to.equal(null);

      const withNow = await fixture<CsTimeInput>(html`<cs-time-input lang="en-GB" with-now></cs-time-input>`);
      withNow.show();
      await waitForEvent(withNow, 'cs-after-show');
      expect(withNow.shadowRoot!.querySelector('.now-button')).to.not.equal(null);
    });

    it('clicking Now sets the value to the current time', async () => {
      const el = await fixture<CsTimeInput>(html`<cs-time-input lang="en-GB" with-now></cs-time-input>`);
      el.show();
      await waitForEvent(el, 'cs-after-show');
      const button = el.shadowRoot!.querySelector<HTMLButtonElement>('.now-button')!;
      button.click();
      await el.updateComplete;
      // Value should now be a valid HH:mm.
      expect(el.value).to.match(/^\d{2}:\d{2}$/);
    });
  });

  describe('events', () => {
    it('emits input on every segment edit', async () => {
      const el = await fixture<CsTimeInput>(html`<cs-time-input lang="en-GB"></cs-time-input>`);
      let inputCount = 0;
      el.addEventListener('input', () => inputCount++);
      const hour = getSegment(el, 'hour');
      hour.focus();
      type(hour, '0');
      type(hour, '9');
      await el.updateComplete;
      expect(inputCount).to.be.greaterThan(0);
    });

    it('emits change on each committed value transition', async () => {
      // Like a native <input type="time">, the picker commits incrementally: each keystroke that produces a new
      // complete wire value fires `change`. Typing the hour alone leaves the value incomplete ('') so it does not
      // fire; once the minute digits arrive, each transition ('' → '09:03' → '09:30') fires a change.
      const el = await fixture<CsTimeInput>(html`<cs-time-input lang="en-GB"></cs-time-input>`);
      const changes: string[] = [];
      el.addEventListener('change', () => changes.push(el.value));
      const hour = getSegment(el, 'hour');
      hour.focus();
      type(hour, '0');
      type(hour, '9');
      await el.updateComplete;
      // No change yet — the wire value is still '' because the minute is empty.
      expect(changes).to.deep.equal([]);
      const minute = getSegment(el, 'minute');
      type(minute, '3');
      type(minute, '0');
      await el.updateComplete;
      // Each completed transition fires once; the final committed value is 09:30.
      expect(changes).to.deep.equal(['09:03', '09:30']);
      expect(el.value).to.equal('09:30');
    });

    it('emits cs-clear when the clear button is activated', async () => {
      const el = await fixture<CsTimeInput>(
        html`<cs-time-input lang="en-GB" value="10:00" with-clear></cs-time-input>`,
      );
      await el.updateComplete;
      let cleared = false;
      el.addEventListener('cs-clear', () => (cleared = true));
      el.shadowRoot!.querySelector<HTMLButtonElement>('.clear-button')!.click();
      expect(cleared).to.equal(true);
    });
  });

  describe('form association', () => {
    it('submits the wire value via form data', async () => {
      const form = await fixture<HTMLFormElement>(
        html`<form>
          <cs-time-input name="t" value="14:30" lang="en-GB"></cs-time-input>
        </form>`,
      );
      await (form.querySelector('cs-time-input') as CsTimeInput).updateComplete;
      const data = new FormData(form);
      expect(data.get('t')).to.equal('14:30');
    });

    it('resets to the default value via form reset', async () => {
      const form = await fixture<HTMLFormElement>(
        html`<form>
          <cs-time-input name="t" value="14:30" lang="en-GB"></cs-time-input>
        </form>`,
      );
      const el = form.querySelector('cs-time-input') as CsTimeInput;
      await el.updateComplete;
      el.value = '09:00';
      await el.updateComplete;
      form.reset();
      await el.updateComplete;
      expect(el.value).to.equal('14:30');
    });

    it('serializes its name and value with JSON', async () => {
      const form = await fixture<HTMLFormElement>(
        html`<form><cs-time-input name="t" value="14:30" lang="en-GB"></cs-time-input></form>`,
      );
      const el = form.querySelector<CsTimeInput>('cs-time-input')!;
      await el.updateComplete;
      const json = serialize(form) as { t: string };
      expect(json.t).to.equal('14:30');
    });

    it('does not add a value to the form when disabled', async () => {
      const form = await fixture<HTMLFormElement>(
        html`<form><cs-time-input name="t" value="14:30" lang="en-GB" disabled></cs-time-input></form>`,
      );
      const el = form.querySelector<CsTimeInput>('cs-time-input')!;
      await el.updateComplete;
      expect(new FormData(form).get('t')).to.equal(null);

      el.disabled = false;
      await el.updateComplete;
      expect(new FormData(form).get('t')).to.equal('14:30');
    });

    it('is included in form data when the form attribute points to an external form', async () => {
      const container = await fixture<HTMLDivElement>(html`
        <div>
          <form id="external"><cs-button type="submit">Submit</cs-button></form>
          <cs-time-input form="external" name="t" value="14:30" lang="en-GB"></cs-time-input>
        </div>
      `);
      const form = container.querySelector('form')!;
      const el = container.querySelector<CsTimeInput>('cs-time-input')!;
      await el.updateComplete;
      expect(new FormData(form).get('t')).to.equal('14:30');
    });

    it('resets to the default value when a cs-button[type=reset] is clicked', async () => {
      const form = await fixture<HTMLFormElement>(html`
        <form>
          <cs-time-input name="t" value="14:30" lang="en-GB"></cs-time-input>
          <cs-button type="reset">Reset</cs-button>
        </form>
      `);
      const el = form.querySelector<CsTimeInput>('cs-time-input')!;
      const button = form.querySelector('cs-button')!;
      await el.updateComplete;

      el.value = '09:00';
      await el.updateComplete;

      setTimeout(() => button.click());
      await oneEvent(form, 'reset');
      await el.updateComplete;
      expect(el.value).to.equal('14:30');
    });

    it('is invalid when required and empty and form.reportValidity() is called', async () => {
      const form = await fixture<HTMLFormElement>(
        html`<form><cs-time-input name="t" lang="en-GB" required></cs-time-input></form>`,
      );
      const el = form.querySelector<CsTimeInput>('cs-time-input')!;
      await el.updateComplete;
      expect(form.reportValidity()).to.equal(false);
      expect(el.validity.valueMissing).to.equal(true);
    });

    it('keeps validation states when the parent form has novalidate', async () => {
      const form = await fixture<HTMLFormElement>(
        html`<form novalidate><cs-time-input lang="en-GB" required></cs-time-input></form>`,
      );
      const el = form.querySelector<CsTimeInput>('cs-time-input')!;
      await el.updateComplete;
      expect(el.validity.valueMissing).to.equal(true);
      expect(el.customStates.has('invalid')).to.equal(true);
    });

    it('emits cs-invalid from form submission when invalid', async () => {
      const form = await fixture<HTMLFormElement>(html`
        <form>
          <cs-time-input name="t" lang="en-GB" required></cs-time-input>
          <cs-button type="submit">Submit</cs-button>
        </form>
      `);
      const el = form.querySelector<CsTimeInput>('cs-time-input')!;
      const submit = form.querySelector('cs-button')!;
      await el.updateComplete;

      let invalid = false;
      el.addEventListener('cs-invalid', () => (invalid = true));
      submit.click();
      expect(invalid).to.equal(true);
    });
  });

  describe('validation', () => {
    it('valueMissing when required and empty', async () => {
      const el = await fixture<CsTimeInput>(html`<cs-time-input lang="en-GB" required></cs-time-input>`);
      await el.updateComplete;
      expect(el.validity.valueMissing).to.equal(true);
    });

    it('valid when required and a complete value is set', async () => {
      const el = await fixture<CsTimeInput>(html`<cs-time-input lang="en-GB" required value="09:00"></cs-time-input>`);
      await el.updateComplete;
      expect(el.validity.valueMissing).to.equal(false);
    });
  });

  describe('accessibility', () => {
    it('segments have role=spinbutton with aria-valuemin/max/now/text', async () => {
      const el = await fixture<CsTimeInput>(html`<cs-time-input lang="en-GB" value="09:30"></cs-time-input>`);
      await el.updateComplete;
      const hour = getSegment(el, 'hour');
      expect(hour.getAttribute('role')).to.equal('spinbutton');
      expect(hour.getAttribute('aria-valuemin')).to.equal('0');
      expect(hour.getAttribute('aria-valuemax')).to.equal('23');
      expect(hour.getAttribute('aria-valuenow')).to.equal('9');
    });

    it('the group has role=group with a label', async () => {
      const el = await fixture<CsTimeInput>(html`<cs-time-input lang="en-GB" label="Start"></cs-time-input>`);
      await el.updateComplete;
      const group = el.shadowRoot!.querySelector<HTMLElement>('[part~="input"]')!;
      expect(group.getAttribute('role')).to.equal('group');
    });

    it('the expand button reports aria-expanded', async () => {
      const el = await fixture<CsTimeInput>(html`<cs-time-input lang="en-GB"></cs-time-input>`);
      const button = el.shadowRoot!.querySelector<HTMLElement>('.expand-button')!;
      expect(button.getAttribute('aria-expanded')).to.equal('false');
      el.show();
      await waitForEvent(el, 'cs-after-show');
      expect(button.getAttribute('aria-expanded')).to.equal('true');
    });
  });

  //
  // Gap #6: ArrowLeft/Right navigation, Home/End, Backspace/Delete clearing (synthetic-event style).
  //
  describe('segment navigation and clearing keys', () => {
    it('ArrowRight moves focus to the next segment', async () => {
      const el = await fixture<CsTimeInput>(html`<cs-time-input lang="en-GB"></cs-time-input>`);
      await el.updateComplete;
      const hour = getSegment(el, 'hour');
      hour.focus();
      type(hour, 'ArrowRight');
      expect(el.shadowRoot!.activeElement).to.equal(getSegment(el, 'minute'));
    });

    it('ArrowLeft moves focus to the previous segment', async () => {
      const el = await fixture<CsTimeInput>(html`<cs-time-input lang="en-GB"></cs-time-input>`);
      await el.updateComplete;
      const minute = getSegment(el, 'minute');
      minute.focus();
      type(minute, 'ArrowLeft');
      expect(el.shadowRoot!.activeElement).to.equal(getSegment(el, 'hour'));
    });

    it('Home jumps to the first segment, End jumps to the last segment', async () => {
      const el = await fixture<CsTimeInput>(html`<cs-time-input lang="en-US"></cs-time-input>`);
      await el.updateComplete;
      const minute = getSegment(el, 'minute');
      minute.focus();
      type(minute, 'Home');
      expect(el.shadowRoot!.activeElement).to.equal(getSegment(el, 'hour'));

      type(getSegment(el, 'hour'), 'End');
      // en-US 12-hour layout ends with the dayPeriod segment.
      expect(el.shadowRoot!.activeElement).to.equal(getSegment(el, 'dayPeriod'));
    });

    it('Backspace clears the focused segment and reverts the wire value toward empty', async () => {
      const el = await fixture<CsTimeInput>(html`<cs-time-input lang="en-GB" value="09:30"></cs-time-input>`);
      await el.updateComplete;
      expect(el.value).to.equal('09:30');
      const minute = getSegment(el, 'minute');
      minute.focus();
      type(minute, 'Backspace');
      await el.updateComplete;
      // With the minute cleared the time is no longer complete, so the wire value reverts to empty.
      expect(el.value).to.equal('');
      expect(minute.getAttribute('aria-valuenow')).to.equal(null);
    });

    it('Delete clears the focused segment', async () => {
      const el = await fixture<CsTimeInput>(html`<cs-time-input lang="en-GB" value="09:30"></cs-time-input>`);
      await el.updateComplete;
      const hour = getSegment(el, 'hour');
      hour.focus();
      type(hour, 'Delete');
      await el.updateComplete;
      expect(el.value).to.equal('');
      expect(hour.getAttribute('aria-valuenow')).to.equal(null);
    });
  });

  //
  // Gap #3: custom validity API.
  //
  describe('setCustomValidity / checkValidity', () => {
    it('setCustomValidity() makes the control invalid with a customError', async () => {
      const el = await fixture<CsTimeInput>(html`<cs-time-input lang="en-GB" value="09:30"></cs-time-input>`);
      await el.updateComplete;
      el.setCustomValidity('Nope');
      await el.updateComplete;
      expect(el.checkValidity()).to.equal(false);
      expect(el.validity.customError).to.equal(true);
      expect(el.validationMessage).to.equal('Nope');
      expect(el.customStates.has('invalid')).to.equal(true);
    });

    it('clearing the custom error restores validity', async () => {
      const el = await fixture<CsTimeInput>(html`<cs-time-input lang="en-GB" value="09:30"></cs-time-input>`);
      await el.updateComplete;
      el.setCustomValidity('Nope');
      await el.updateComplete;
      expect(el.checkValidity()).to.equal(false);

      el.setCustomValidity('');
      await el.updateComplete;
      expect(el.checkValidity()).to.equal(true);
      expect(el.validity.customError).to.equal(false);
      expect(el.validationMessage).to.equal('');
      expect(el.customStates.has('invalid')).to.equal(false);
    });

    it('emits cs-invalid when checkValidity() fails on a custom error', async () => {
      const el = await fixture<CsTimeInput>(html`<cs-time-input lang="en-GB" value="09:30"></cs-time-input>`);
      await el.updateComplete;
      el.setCustomValidity('Nope');
      await el.updateComplete;
      const invalidSpy = sinon.spy();
      el.addEventListener('cs-invalid', invalidSpy);
      expect(el.reportValidity()).to.equal(false);
      expect(invalidSpy).to.have.been.calledOnce;
    });
  });

  //
  // Gap #4: min / max / step constraint validation.
  //
  // min/max/step are mirrored onto a hidden native `<input type="time">` and surfaced into Cornerstone
  // validity via MirrorValidator, so the component reports rangeUnderflow/rangeOverflow/stepMismatch
  // exactly as a native time input would (including reversed/overnight min > max ranges).
  //
  describe('min / max / step constraint validation', () => {
    it('a value below min reports rangeUnderflow and is invalid', async () => {
      const el = await fixture<CsTimeInput>(
        html`<cs-time-input lang="en-GB" min="09:00" value="08:00"></cs-time-input>`,
      );
      await el.updateComplete;
      expect(el.valueInput.min).to.equal('09:00');
      expect(el.validity.rangeUnderflow).to.equal(true);
      expect(el.validity.valid).to.equal(false);
      expect(el.checkValidity()).to.equal(false);
    });

    it('a value above max reports rangeOverflow and is invalid', async () => {
      const el = await fixture<CsTimeInput>(
        html`<cs-time-input lang="en-GB" max="17:00" value="18:00"></cs-time-input>`,
      );
      await el.updateComplete;
      expect(el.valueInput.max).to.equal('17:00');
      expect(el.validity.rangeOverflow).to.equal(true);
      expect(el.validity.valid).to.equal(false);
    });

    it('a value within [min, max] is valid', async () => {
      const el = await fixture<CsTimeInput>(
        html`<cs-time-input lang="en-GB" min="09:00" max="17:00" value="12:00"></cs-time-input>`,
      );
      await el.updateComplete;
      expect(el.validity.valid).to.equal(true);
      expect(el.validity.rangeUnderflow).to.equal(false);
      expect(el.validity.rangeOverflow).to.equal(false);
    });

    it('an overnight (min > max) range invalidates a value in the excluded window', async () => {
      const el = await fixture<CsTimeInput>(
        html`<cs-time-input lang="en-GB" min="22:00" max="06:00" value="12:00"></cs-time-input>`,
      );
      await el.updateComplete;
      expect(el.valueInput.min).to.equal('22:00');
      expect(el.valueInput.max).to.equal('06:00');
      // 12:00 falls outside the allowed 22:00–06:00 (wrapping) window.
      expect(el.validity.valid).to.equal(false);
    });

    it('an overnight (min > max) range accepts a value inside the wrapped window', async () => {
      const el = await fixture<CsTimeInput>(
        html`<cs-time-input lang="en-GB" min="22:00" max="06:00" value="23:30"></cs-time-input>`,
      );
      await el.updateComplete;
      expect(el.validity.valid).to.equal(true);
    });

    it('a step-misaligned value reports stepMismatch', async () => {
      const el = await fixture<CsTimeInput>(
        html`<cs-time-input lang="en-GB" step="900" value="09:07"></cs-time-input>`,
      );
      await el.updateComplete;
      expect(el.valueInput.step).to.equal('900');
      expect(el.validity.stepMismatch).to.equal(true);
      expect(el.validity.valid).to.equal(false);
    });

    it('step="any" never reports stepMismatch', async () => {
      const el = await fixture<CsTimeInput>(
        html`<cs-time-input lang="en-GB" step="any" value="09:07:13"></cs-time-input>`,
      );
      await el.updateComplete;
      expect(el.valueInput.step).to.equal('any');
      expect(el.validity.stepMismatch).to.equal(false);
      expect(el.validity.valid).to.equal(true);
    });

    it('revalidates when min changes reactively', async () => {
      const el = await fixture<CsTimeInput>(html`<cs-time-input lang="en-GB" value="08:00"></cs-time-input>`);
      await el.updateComplete;
      expect(el.checkValidity()).to.equal(true);
      el.min = '09:00';
      await el.updateComplete;
      expect(el.validity.rangeUnderflow).to.equal(true);
      expect(el.checkValidity()).to.equal(false);
      el.min = '07:00';
      await el.updateComplete;
      expect(el.checkValidity()).to.equal(true);
    });
  });

  //
  // Gap #5: user-invalid / assumeInteractionOn.
  //
  describe('user-invalid state', () => {
    it('a required empty time-input is NOT user-invalid before interaction', async () => {
      const el = await fixture<CsTimeInput>(html`<cs-time-input lang="en-GB" required></cs-time-input>`);
      await el.updateComplete;
      expect(el.validity.valueMissing).to.equal(true);
      // Invalid, but the user hasn't interacted yet.
      expect(el.customStates.has('invalid')).to.equal(true);
      expect(el.customStates.has('user-invalid')).to.equal(false);
    });

    it('becomes user-invalid after editing a segment (assumeInteractionOn=["input"])', async () => {
      const el = await fixture<CsTimeInput>(html`<cs-time-input lang="en-GB" required></cs-time-input>`);
      await el.updateComplete;
      const hour = getSegment(el, 'hour');
      hour.focus();
      // A single segment edit fires `input`, which marks the field as interacted.
      type(hour, '0');
      type(hour, '9');
      await el.updateComplete;
      // The value is still incomplete (minute empty), so it remains invalid — but now interacted.
      expect(el.validity.valueMissing).to.equal(true);
      expect(el.customStates.has('user-invalid')).to.equal(true);
    });
  });

  //
  // Gap #7: seconds segment value composition.
  //
  describe('seconds segment composition', () => {
    it('types and commits HH:MM:SS when seconds are shown (step=1)', async () => {
      const el = await fixture<CsTimeInput>(html`<cs-time-input lang="en-GB" step="1"></cs-time-input>`);
      await el.updateComplete;
      const hour = getSegment(el, 'hour');
      hour.focus();
      type(hour, '0');
      type(hour, '9');
      type(getSegment(el, 'minute'), '3');
      type(getSegment(el, 'minute'), '0');
      type(getSegment(el, 'second'), '1');
      type(getSegment(el, 'second'), '5');
      await el.updateComplete;
      expect(el.value).to.equal('09:30:15');
    });

    it('shows the seconds segment at the withSecondsForStep boundary (step=90, 90 % 60 !== 0)', async () => {
      const el = await fixture<CsTimeInput>(html`<cs-time-input lang="en-GB" step="90"></cs-time-input>`);
      await el.updateComplete;
      const fields = getSegments(el).map((s) => s.dataset.segment);
      expect(fields).to.include('second');
    });

    it('valueAsDate includes the seconds component', async () => {
      const el = await fixture<CsTimeInput>(
        html`<cs-time-input lang="en-GB" step="1" value="09:30:15"></cs-time-input>`,
      );
      await el.updateComplete;
      const d = el.valueAsDate!;
      expect(d.getHours()).to.equal(9);
      expect(d.getMinutes()).to.equal(30);
      expect(d.getSeconds()).to.equal(15);
    });
  });

  //
  // Gap #8: Date object and null value setters.
  //
  describe('value setter accepts Date and null', () => {
    it('accepts a Date and converts to the wire value (HH:mm)', async () => {
      const el = await fixture<CsTimeInput>(html`<cs-time-input lang="en-GB"></cs-time-input>`);
      await el.updateComplete;
      const date = new Date();
      date.setHours(7, 5, 0, 0);
      el.value = date;
      await el.updateComplete;
      expect(el.value).to.equal('07:05');
      expect(getSegment(el, 'hour').getAttribute('aria-valuenow')).to.equal('7');
      expect(getSegment(el, 'minute').getAttribute('aria-valuenow')).to.equal('5');
    });

    it('accepts a Date and includes seconds when the seconds segment is shown', async () => {
      const el = await fixture<CsTimeInput>(html`<cs-time-input lang="en-GB" step="1"></cs-time-input>`);
      await el.updateComplete;
      const date = new Date();
      date.setHours(7, 5, 42, 0);
      el.value = date;
      await el.updateComplete;
      expect(el.value).to.equal('07:05:42');
    });

    it('accepts null and clears the value', async () => {
      const el = await fixture<CsTimeInput>(html`<cs-time-input lang="en-GB" value="09:30"></cs-time-input>`);
      await el.updateComplete;
      el.value = null;
      await el.updateComplete;
      expect(el.value).to.equal('');
      expect(el.valueAsDate).to.equal(null);
      expect(getSegment(el, 'hour').getAttribute('aria-valuenow')).to.equal(null);
    });
  });

  //
  // Gap #2: Real keyboard interaction via sendKeys (real focus, not synthetic keydown).
  //
  describe('real keyboard (sendKeys)', () => {
    it('Tab leaves the segment group (roving tabindex) rather than moving between segments', async () => {
      // The segments form a single ARIA spinbutton group with roving tabindex: only the active segment is
      // tabbable, so Tab exits the group to the next focusable control. ArrowLeft/Right move between segments
      // (covered separately).
      const el = await fixture<CsTimeInput>(html`<cs-time-input lang="en-GB"></cs-time-input>`);
      await el.updateComplete;
      getSegment(el, 'hour').focus();
      expect(el.shadowRoot!.activeElement).to.equal(getSegment(el, 'hour'));
      await sendKeys({ press: 'Tab' });
      // Focus is no longer on any segment.
      const active = el.shadowRoot!.activeElement;
      expect(active).to.not.equal(getSegment(el, 'hour'));
      expect(active).to.not.equal(getSegment(el, 'minute'));
    });

    it('typing digits with a real keyboard fills hour + minute and commits a value', async () => {
      const el = await fixture<CsTimeInput>(html`<cs-time-input lang="en-GB"></cs-time-input>`);
      await el.updateComplete;
      getSegment(el, 'hour').focus();
      await sendKeys({ type: '0930' });
      await el.updateComplete;
      expect(el.value).to.equal('09:30');
    });

    it('ArrowUp steps the focused segment with a real keyboard', async () => {
      const el = await fixture<CsTimeInput>(html`<cs-time-input lang="en-GB" value="09:30"></cs-time-input>`);
      await el.updateComplete;
      getSegment(el, 'minute').focus();
      await sendKeys({ press: 'ArrowUp' });
      await el.updateComplete;
      expect(el.value).to.equal('09:31');
    });
  });

  //
  // Gap #1: SSR + hydration. A high-value subset run across both client-only and SSR+hydrated fixtures.
  //
  for (const fixture of fixtures) {
    describe(`SSR + hydration (${fixture.type})`, () => {
      // The default theme's offset token is 1px. The second case moves it, so a typed-in 2px cannot pass.
      for (const { title, style, offset } of [
        { title: 'sit 2px off in the default theme', style: '', offset: '2px' },
        { title: 'follow the focus offset token', style: '--cs-focus-ring-offset: 3px', offset: '6px' },
      ]) {
        it(`draws the column and Now button focus rings so they ${title}`, async () => {
          const el = await fixture<CsTimeInput>(
            html`<cs-time-input lang="en-GB" with-now style=${style}></cs-time-input>`,
          );
          await el.updateComplete;
          getSegment(el, 'hour').focus();
          const shown = waitForEvent(el, 'cs-after-show');
          await sendKeys({ press: 'Alt+ArrowDown' });
          await shown;

          const column = el.shadowRoot!.querySelector<HTMLElement>('.column')!;
          await waitUntil(() => column.matches(':focus-visible'), 'the column never showed its focus ring');
          expect(getComputedStyle(column).outlineOffset).to.equal(offset);

          const nowButton = el.shadowRoot!.querySelector<HTMLElement>('.now-button')!;
          nowButton.focus();
          await waitUntil(() => nowButton.matches(':focus-visible'), 'the Now button never showed its focus ring');
          expect(getComputedStyle(nowButton).outlineOffset).to.equal(offset);
        });
      }

      it('renders 2 segments (hour, minute) in a 24-hour locale', async () => {
        const el = await fixture<CsTimeInput>(html`<cs-time-input lang="en-GB"></cs-time-input>`);
        await el.updateComplete;
        const fields = getSegments(el).map((s) => s.dataset.segment);
        expect(fields).to.deep.equal(['hour', 'minute']);
      });

      it('renders the dayPeriod segment in a 12-hour locale', async () => {
        const el = await fixture<CsTimeInput>(html`<cs-time-input lang="en-US"></cs-time-input>`);
        await el.updateComplete;
        const fields = getSegments(el).map((s) => s.dataset.segment);
        expect(fields).to.include.members(['hour', 'minute', 'dayPeriod']);
      });

      it('composes the value from a string attribute and survives hydration', async () => {
        const el = await fixture<CsTimeInput>(html`<cs-time-input lang="en-GB" value="14:30"></cs-time-input>`);
        await el.updateComplete;
        expect(el.value).to.equal('14:30');
        expect(getSegment(el, 'hour').getAttribute('aria-valuenow')).to.equal('14');
        expect(getSegment(el, 'minute').getAttribute('aria-valuenow')).to.equal('30');
      });

      it('serializes its value via FormData', async () => {
        const form = await fixture<HTMLFormElement>(
          html`<form><cs-time-input name="t" value="14:30" lang="en-GB"></cs-time-input></form>`,
        );
        const el = form.querySelector<CsTimeInput>('cs-time-input')!;
        await el.updateComplete;
        expect(new FormData(form).get('t')).to.equal('14:30');
      });

      it('is accessible with a label and value', async () => {
        const el = await fixture<CsTimeInput>(
          html`<cs-time-input label="Start" value="09:30" lang="en-GB"></cs-time-input>`,
        );
        await el.updateComplete;
        await expect(el).to.be.accessible();
      });
    });
  }

  for (const fixture of fixtures) {
    describe(`keys while the popup opens, with "${fixture.type}" rendering`, () => {
      /** The segment or column that has focus. */
      function focusedPart(el: CsTimeInput) {
        const active = el.shadowRoot!.activeElement as HTMLElement | null;
        return active?.dataset.segment ? `segment ${active.dataset.segment}` : `column ${active?.dataset.field}`;
      }

      /** Opens the popup by the keyboard or the expand button, with its show animation held open for 10s. */
      async function startOpening(opener: string) {
        const el = await fixture<CsTimeInput>(
          html`<cs-time-input
            lang="en-GB"
            label="Start"
            value="10:30"
            style="--cs-show-duration: 10s"
          ></cs-time-input>`,
        );
        const popup = el.shadowRoot!.querySelector<CsPopup>('cs-popup')!;
        if (opener === 'the expand button') {
          el.shadowRoot!.querySelector<HTMLElement>('[part~="expand-button"]')!.click();
        } else {
          getSegment(el, 'hour').focus();
          await sendKeys({ press: 'Alt+ArrowDown' });
        }
        await waitUntil(() => popup.popup.classList.contains('show'), 'the popup should start its show animation');
        return { el, popup };
      }

      for (const opener of ['Alt+ArrowDown', 'the expand button']) {
        for (const { key, value, focus, open } of [
          { key: 'ArrowDown', value: '11:30', focus: 'column hour', open: true },
          { key: 'ArrowUp', value: '09:30', focus: 'column hour', open: true },
          { key: 'Tab', value: '10:30', focus: 'column minute', open: true },
          { key: 'Enter', value: '10:30', focus: 'segment hour', open: false },
          { key: 'Escape', value: '10:30', focus: 'segment hour', open: false },
          { key: 'Alt+ArrowUp', value: '10:30', focus: 'segment hour', open: false },
          { key: 'Alt+ArrowDown', value: '10:30', focus: 'column hour', open: true },
        ]) {
          for (const timing of ['during', 'after']) {
            it(`handles ${key} ${timing} the show animation, when opened by ${opener}`, async () => {
              const { el, popup } = await startOpening(opener);
              if (timing === 'after') {
                const shown = oneEvent(el, 'cs-after-show');
                finishAnimations(popup);
                await shown;
              }

              await sendKeys({ press: key });
              await settleAnimations(popup);
              await settleAnimations(popup);
              await waitUntil(() => popup.active === open);
              await el.updateComplete;

              expect(el.value).to.equal(value);
              expect(el.open).to.equal(open);
              expect(focusedPart(el)).to.equal(focus);
            });
          }
        }
      }

      for (const timing of ['during', 'after']) {
        it(`closes only the popup with Escape ${timing} the show animation, in a dialog`, async () => {
          const dialog = await fixture<CsDialog>(html`
            <cs-dialog label="Shift" open>
              <cs-time-input lang="en-GB" label="Start" value="10:30" style="--cs-show-duration: 10s"></cs-time-input>
            </cs-dialog>
          `);
          const el = dialog.querySelector<CsTimeInput>('cs-time-input')!;
          const popup = el.shadowRoot!.querySelector<CsPopup>('cs-popup')!;
          await settleAnimations(dialog);
          getSegment(el, 'hour').focus();
          await sendKeys({ press: 'Alt+ArrowDown' });
          await waitUntil(() => focusedPart(el) === 'column hour');
          if (timing === 'after') {
            const shown = oneEvent(el, 'cs-after-show');
            finishAnimations(popup);
            await shown;
          }

          const dialogHide = sinon.spy();
          dialog.addEventListener('cs-hide', (event) => event.target === dialog && dialogHide());
          await sendKeys({ press: 'Escape' });
          await waitUntil(() => !popup.active);

          expect(el.open).to.be.false;
          expect(dialogHide.called).to.be.false;
          expect(dialog.open).to.be.true;
        });
      }

      it('changes nothing from the popup when readonly, but still moves between columns', async () => {
        const el = await fixture<CsTimeInput>(
          html`<cs-time-input lang="en-GB" label="Start" value="10:30" readonly with-now></cs-time-input>`,
        );
        const events = sinon.spy();
        el.addEventListener('input', events);
        el.addEventListener('change', events);
        await el.show();
        const columns = [...el.shadowRoot!.querySelectorAll<HTMLElement>('.column')];
        columns[0].focus();
        const column = columns[0];
        for (const [press, scrolledTo] of [
          ['End', () => column.scrollHeight - column.clientHeight],
          ['Home', () => 0],
        ] as const) {
          await sendKeys({ press });
          // The keys scroll the list instead, or the times out of view could not be read by keyboard.
          await waitUntil(() => Math.abs(column.scrollTop - scrolledTo()) < 2, `${press} should scroll the column`);
        }
        await sendKeys({ press: 'ArrowDown' });
        await sendKeys({ press: 'PageUp' });
        expect(columns.every((listbox) => listbox.getAttribute('aria-readonly') === 'true')).to.be.true;
        expect(el.shadowRoot!.querySelector<HTMLButtonElement>('.now-button')!.disabled).to.be.true;
        await expect(el).to.be.accessible();
        columns[0].querySelector<HTMLElement>('[data-value="12"]')!.click();
        el.shadowRoot!.querySelector<HTMLElement>('.now-button')!.click();
        await el.updateComplete;
        expect(el.value).to.equal('10:30');
        expect(events.called).to.be.false;

        await sendKeys({ press: 'ArrowRight' });
        expect(focusedPart(el)).to.equal('column minute');
        await sendKeys({ press: 'Escape' });
        expect(el.open).to.be.false;
      });

      for (const state of ['rendered open', 'moved in the page while open']) {
        for (const part of ['.column', '[data-segment="hour"]']) {
          it(`closes with Escape from ${part} when ${state}`, async () => {
            const el = await fixture<CsTimeInput>(
              html`<cs-time-input lang="en-GB" label="Start" value="10:30" open></cs-time-input>`,
            );
            if (state !== 'rendered open') {
              const parent = el.parentElement!;
              el.remove();
              parent.append(el);
              await el.updateComplete;
            }
            el.shadowRoot!.querySelector<HTMLElement>(part)!.focus();
            await sendKeys({ press: 'Escape' });
            expect(el.open).to.be.false;
          });
        }
      }

      it('moves between columns the way they look in a right-to-left page', async () => {
        const el = await fixture<CsTimeInput>(
          html`<cs-time-input lang="en-GB" dir="rtl" label="Start" value="10:30:15" step="1"></cs-time-input>`,
        );
        await el.show();
        const columns = [...el.shadowRoot!.querySelectorAll<HTMLElement>('.column')];
        // With two, both arrows would wrap to the same one.
        expect(columns.length).to.equal(3);
        columns[0].focus();
        await sendKeys({ press: 'ArrowLeft' });
        expect(el.shadowRoot!.activeElement === columns[1]).to.be.true;
        expect(columns[1].getBoundingClientRect().left).to.be.below(columns[0].getBoundingClientRect().left);
      });

      for (const { from, step, column, key, to } of [
        { from: '10:32', step: 300, column: 'minute', key: 'ArrowDown', to: '10:35' },
        { from: '10:32', step: 300, column: 'minute', key: 'ArrowUp', to: '10:30' },
        { from: '10:58', step: 300, column: 'minute', key: 'ArrowDown', to: '10:00' },
        { from: '10:58', step: 300, column: 'minute', key: 'ArrowUp', to: '10:55' },
        { from: '10:32', step: 300, column: 'minute', key: 'PageDown', to: '10:55' },
        { from: '10:32', step: 300, column: 'minute', key: 'PageUp', to: '10:10' },
      ]) {
        it(`steps from ${from} to ${to} with ${key} when the list goes by ${step / 60} minutes`, async () => {
          const el = await fixture<CsTimeInput>(
            html`<cs-time-input lang="en-GB" label="Start" value=${from} step=${step}></cs-time-input>`,
          );
          await el.show();
          const part = el.shadowRoot!.querySelector<HTMLElement>(`.column[data-field="${column}"]`)!;
          expect(part.hasAttribute('aria-activedescendant')).to.be.false;
          part.focus();
          await sendKeys({ press: key });
          await el.updateComplete;
          expect(el.value).to.equal(to);
          expect(el.shadowRoot!.getElementById(part.getAttribute('aria-activedescendant')!)).to.exist;
        });
      }

      for (const { key, value } of [
        { key: 'ArrowDown', value: '0' },
        { key: 'ArrowUp', value: '23' },
      ]) {
        it(`picks option ${value} with ${key} in an empty column`, async () => {
          const el = await fixture<CsTimeInput>(html`<cs-time-input lang="en-GB" label="Start"></cs-time-input>`);
          await el.show();
          const column = el.shadowRoot!.querySelector<HTMLElement>('.column')!;
          column.focus();
          await sendKeys({ press: key });
          await el.updateComplete;
          expect(column.querySelector<HTMLElement>('[aria-selected="true"]')!.dataset.value).to.equal(value);
        });
      }

      it('shows the current time in each column before the show animation ends', async () => {
        const el = await fixture<CsTimeInput>(
          html`<cs-time-input
            lang="en-GB"
            label="Start"
            value="22:45"
            style="--cs-show-duration: 10s"
          ></cs-time-input>`,
        );
        const popup = el.shadowRoot!.querySelector<CsPopup>('cs-popup')!;
        const columns = [...el.shadowRoot!.querySelectorAll<HTMLElement>('.column')];
        columns.forEach((column) => (column.style.scrollBehavior = 'auto'));
        el.open = true;
        await waitUntil(() => popup.popup.classList.contains('show'));
        for (const column of columns) {
          const picked = column.querySelector('[aria-selected="true"]')!.getBoundingClientRect();
          const box = column.getBoundingClientRect();
          expect(picked.top).to.be.at.least(box.top - 1);
          expect(picked.bottom).to.be.at.most(box.bottom + 1);
        }
      });

      // Each of these ends with the popup closed, so the next Escape belongs to the dialog.
      for (const { title, attributes, act } of [
        {
          title: 'moved and opened in the same task, then closed',
          attributes: '',
          act: async (el: CsTimeInput, dialog: CsDialog) => {
            const shown = oneEvent(el, 'cs-after-show');
            el.open = true;
            dialog.append(el);
            await shown;
            const hidden = oneEvent(el, 'cs-after-hide');
            el.open = false;
            await hidden;
          },
        },
        {
          title: 'moved and opened in the same task, but the open was cancelled',
          attributes: '',
          act: async (el: CsTimeInput, dialog: CsDialog) => {
            el.addEventListener('cs-show', (event) => event.preventDefault(), { once: true });
            el.open = true;
            dialog.append(el);
            await el.updateComplete;
          },
        },
        {
          title: 'disabled while open',
          attributes: '',
          act: async (el: CsTimeInput) => {
            await el.show();
            el.disabled = true;
            await el.updateComplete;
          },
        },
        {
          title: 'enabled and disabled again while open',
          attributes: 'open disabled',
          act: async (el: CsTimeInput) => {
            el.disabled = false;
            await el.updateComplete;
            el.disabled = true;
            await el.updateComplete;
          },
        },
        {
          title: 'removed, then enabled while open',
          attributes: 'open disabled',
          act: async (el: CsTimeInput) => {
            el.remove();
            el.disabled = false;
            await el.updateComplete;
          },
        },
        {
          title: 'removed before its first render while open',
          attributes: '',
          act: async (_el: CsTimeInput, dialog: CsDialog) => {
            const late = document.createElement('cs-time-input');
            late.open = true;
            dialog.append(late);
            late.remove();
            await late.updateComplete;
          },
        },
      ]) {
        it(`leaves Escape to a dialog around it when ${title}`, async () => {
          const dialog = await fixture<CsDialog>(html`
            <cs-dialog label="Shift" open>
              <cs-time-input
                lang="en-GB"
                label="Start"
                value="10:30"
                ?open=${attributes.includes('open')}
                ?disabled=${attributes.includes('disabled')}
              ></cs-time-input>
              <button>Save</button>
            </cs-dialog>
          `);
          await settleAnimations(dialog);
          // Before `act`, since a listener left behind would clean itself up when focus moves.
          dialog.querySelector('button')!.focus();
          await act(dialog.querySelector<CsTimeInput>('cs-time-input')!, dialog);

          await sendKeys({ press: 'Escape' });
          await waitUntil(() => !dialog.open, 'Escape should close the dialog');
        });
      }

      it('closes with Escape when it was rendered open and disabled, then enabled', async () => {
        const el = await fixture<CsTimeInput>(
          html`<cs-time-input lang="en-GB" label="Start" value="10:30" open disabled></cs-time-input>`,
        );
        el.disabled = false;
        await el.updateComplete;
        el.shadowRoot!.querySelector<HTMLElement>('.column')!.focus();
        await sendKeys({ press: 'Escape' });
        expect(el.open).to.be.false;
      });

      it('closes quietly when disabled with focus in a column, and leaves the disabled field alone', async () => {
        const el = await fixture<CsTimeInput>(
          html`<cs-time-input lang="en-US" label="Start" value="10:30"></cs-time-input>`,
        );
        getSegment(el, 'dayPeriod').focus();
        await sendKeys({ press: 'Alt+ArrowDown' });
        await waitUntil(() => focusedPart(el).startsWith('column'));
        // Disabling is not a close an app can refuse.
        const hide = sinon.spy((event: Event) => event.preventDefault());
        el.addEventListener('cs-hide', hide);
        el.disabled = true;
        await el.updateComplete;
        await aTimeout(0);

        expect(el.open).to.be.false;
        expect(hide.called).to.be.false;
        expect(el.shadowRoot!.querySelector<CsPopup>('cs-popup')!.active).to.be.false;
        expect(getSegments(el).some((segment) => segment.tabIndex === 0)).to.be.false;
      });

      it('shows no popup when a cs-show listener disables it', async () => {
        const el = await fixture<CsTimeInput>(
          html`<cs-time-input lang="en-GB" label="Start" value="10:30"></cs-time-input>`,
        );
        el.addEventListener('cs-show', () => (el.disabled = true), { once: true });
        el.open = true;
        await el.updateComplete;
        await aTimeout(0);
        const popup = el.shadowRoot!.querySelector<CsPopup>('cs-popup')!;
        await popup.updateComplete;

        expect(el.open).to.be.false;
        expect(popup.active).to.be.false;
        expect(popup.popup.matches(':popover-open')).to.be.false;
      });

      it('does not mark Escape as handled in a column of a disabled input, which cannot close', async () => {
        const el = await fixture<CsTimeInput>(
          html`<cs-time-input lang="en-GB" label="Start" value="10:30" open disabled></cs-time-input>`,
        );
        const prevented: boolean[] = [];
        el.parentElement!.addEventListener('keydown', (event) => prevented.push(event.defaultPrevented));
        el.shadowRoot!.querySelector<HTMLElement>('.column')!.focus();
        await sendKeys({ press: 'Escape' });
        expect(prevented).to.deep.equal([false]);
      });

      it('keeps an arrow key from scrolling the page when a readonly column has nothing to scroll', async () => {
        const el = await fixture<CsTimeInput>(
          html`<cs-time-input lang="en-US" label="Start" value="10:30" readonly></cs-time-input>`,
        );
        await el.show();
        const prevented: boolean[] = [];
        el.parentElement!.addEventListener('keydown', (event) => prevented.push(event.defaultPrevented));
        el.shadowRoot!.querySelector<HTMLElement>('.column[data-field="dayPeriod"]')!.focus();
        await sendKeys({ press: 'ArrowDown' });
        expect(prevented).to.deep.equal([true]);
        expect(el.value).to.equal('10:30');
      });

      it('marks Escape from a column as handled for the elements around it', async () => {
        const { el } = await startOpening('Alt+ArrowDown');
        const prevented: boolean[] = [];
        el.parentElement!.addEventListener('keydown', (event) => prevented.push(event.defaultPrevented), {
          once: true,
        });
        await sendKeys({ press: 'Escape' });
        expect(prevented).to.deep.equal([true]);
      });

      it('scrolls to the option Home and End pick', async () => {
        const el = await fixture<CsTimeInput>(
          html`<cs-time-input lang="en-GB" label="Start" value="10:30"></cs-time-input>`,
        );
        await el.show();
        const column = el.shadowRoot!.querySelector<HTMLElement>('.column')!;
        column.style.scrollBehavior = 'auto';
        column.focus();
        for (const press of ['End', 'Home']) {
          await sendKeys({ press });
          await waitUntil(() => {
            const picked = column.querySelector('[aria-selected="true"]')!.getBoundingClientRect();
            const box = column.getBoundingClientRect();
            return picked.top >= box.top - 1 && picked.bottom <= box.bottom + 1;
          }, `the option ${press} picked should be in view`);
        }
      });

      it('does not move focus into the columns after an open that was cancelled', async () => {
        const el = await fixture<CsTimeInput>(
          html`<cs-time-input lang="en-GB" label="Start" value="10:30"></cs-time-input>`,
        );
        getSegment(el, 'hour').focus();
        el.addEventListener('cs-show', (event) => event.preventDefault(), { once: true });
        await sendKeys({ press: 'Alt+ArrowDown' });
        await el.updateComplete;
        expect(el.open).to.be.false;

        await el.show();
        expect(focusedPart(el)).to.equal('segment hour');
      });

      it('points aria-activedescendant at the current option as soon as the column has focus', async () => {
        const { el } = await startOpening('Alt+ArrowDown');
        const column = el.shadowRoot!.activeElement as HTMLElement;
        expect(focusedPart(el)).to.equal('column hour');
        const option = el.shadowRoot!.getElementById(column.getAttribute('aria-activedescendant')!)!;
        expect(option.dataset.value).to.equal('10');
        expect(option.getAttribute('aria-selected')).to.equal('true');
      });

      it('keeps the column an arrow key moved to when Alt+ArrowDown was pressed in an open popup', async () => {
        const { el, popup } = await startOpening('Alt+ArrowDown');
        getSegment(el, 'hour').focus();
        await sendKeys({ press: 'Alt+ArrowDown' });
        await sendKeys({ press: 'ArrowRight' });
        expect(focusedPart(el)).to.equal('column minute');
        const shown = oneEvent(el, 'cs-after-show');
        finishAnimations(popup);
        await shown;
        expect(focusedPart(el)).to.equal('column minute');
      });
    });
  }

  describe('trailing affordance alignment', () => {
    // The expand and clear icons must sit on the same vertical axis as <cs-select>'s, so a
    // time input lines up with the surrounding form controls. Guards the shared
    // segmented-field styles against silent regressions.
    function iconCenterFromRight(host: HTMLElement, partSelector: string): number {
      const part = host.shadowRoot!.querySelector(partSelector);
      // The trailing parts are <slot> elements; a custom-slotted icon is assigned content, not a
      // child, so fall back to assignedElements() before measuring the slot wrapper itself.
      let icon: Element | null | undefined = part?.querySelector('cs-icon');
      if (!icon && part instanceof HTMLSlotElement) {
        icon = part.assignedElements()[0];
      }
      const target = icon ?? part!;
      const iconRect = target.getBoundingClientRect();
      const hostRect = host.getBoundingClientRect();
      return hostRect.right - (iconRect.left + iconRect.right) / 2;
    }

    it('aligns the expand icon and clear button with <cs-select>', async () => {
      const container = await fixture(html`
        <div>
          <cs-select with-clear value="a"><cs-option value="a">A</cs-option></cs-select>
          <cs-time-input with-clear value="22:03:00"></cs-time-input>
        </div>
      `);
      const select = container.querySelector<HTMLElement & { updateComplete: Promise<unknown> }>('cs-select')!;
      const time = container.querySelector<CsTimeInput>('cs-time-input')!;
      await Promise.all([customElements.whenDefined('cs-select'), customElements.whenDefined('cs-time-input')]);
      await select.updateComplete;
      await time.updateComplete;
      await aTimeout(50);

      const expandDelta = Math.abs(
        iconCenterFromRight(time, '[part~="expand-icon"]') - iconCenterFromRight(select, '[part~="expand-icon"]'),
      );
      const clearDelta = Math.abs(
        iconCenterFromRight(time, '[part~="clear-button"]') - iconCenterFromRight(select, '[part~="clear-button"]'),
      );

      expect(expandDelta, 'expand icon is off the select trailing axis').to.be.lessThan(2);
      expect(clearDelta, 'clear button is off the select trailing axis').to.be.lessThan(2);
    });

    it('keeps the expand icon on the <cs-select> axis with no clear button', async () => {
      // No with-clear/value: only the expand button is rendered. Confirms the expand button stays
      // anchored to the trailing edge independently of whether the clear button is present.
      const container = await fixture(html`
        <div>
          <cs-select><cs-option value="a">A</cs-option></cs-select>
          <cs-time-input></cs-time-input>
        </div>
      `);
      const select = container.querySelector<HTMLElement & { updateComplete: Promise<unknown> }>('cs-select')!;
      const time = container.querySelector<CsTimeInput>('cs-time-input')!;
      await Promise.all([customElements.whenDefined('cs-select'), customElements.whenDefined('cs-time-input')]);
      await select.updateComplete;
      await time.updateComplete;
      await aTimeout(50);

      expect(time.shadowRoot!.querySelector('[part~="clear-button"]'), 'clear button should be absent').to.equal(null);
      const expandDelta = Math.abs(
        iconCenterFromRight(time, '[part~="expand-icon"]') - iconCenterFromRight(select, '[part~="expand-icon"]'),
      );
      expect(expandDelta, 'expand icon is off the select trailing axis without a clear button').to.be.lessThan(2);
    });
  });
});
