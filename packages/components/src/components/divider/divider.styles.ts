import { css } from 'lit';

export default css`
  :host(:not([orientation='vertical'])) {
    display: block;
    border-top: solid var(--cs-divider-width, var(--cs-border-width-s))
      var(--cs-divider-color, var(--cs-color-surface-border));
    margin: var(--cs-divider-spacing, var(--cs-space-m)) 0;
  }

  :host([orientation='vertical']) {
    display: inline-block;
    /* Fill the row in a flex or grid container, whatever its align-items says. A percentage height would block
       this: an item only stretches while its height is auto, and a row sized by its content gives a percentage
       nothing to resolve against. */
    align-self: stretch;
    border-inline-start: solid var(--cs-divider-width, var(--cs-border-width-s))
      var(--cs-divider-color, var(--cs-color-surface-border));
    margin: 0 var(--cs-divider-spacing, var(--cs-space-m));
    /* Still fills a parent with a set height that is not a flex or grid container. Where the parent's height comes
       from its content this is no minimum at all, so the one-line floor is the pseudo-element below; max(1lh, 100%)
       would lose the floor there in Firefox and WebKit. */
    min-block-size: 100%;
  }

  :host([orientation='vertical'])::before {
    content: '';
    display: block;
    block-size: 1lh;
  }
`;
