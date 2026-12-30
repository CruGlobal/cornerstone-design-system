import { css } from 'lit';

export default css`
  :host {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    position: relative;
    /*
     * The font size below is 0.4 of the avatar, measured against the text around it, and 2.5em (1 / 0.4) turns that back
     * into the full size. Reading --cs-avatar-size here would measure an em size against the avatar's own font size. A
     * container that sets a font size on a slotted avatar has to set its width and height too. dropdown-item and slider
     * do, and repeat the 3rem default. The docs in avatar.ts name it too, so change all four.
     */
    width: 2.5em;
    height: 2.5em;
    color: var(--cs-color-neutral-on-normal);
    font: inherit;
    font-size: calc(var(--cs-avatar-size, 3rem) * 0.4);
    vertical-align: middle;
    background-color: var(--cs-color-neutral-fill-normal);
    border-radius: var(--cs-border-radius-circle);
    user-select: none;
    -webkit-user-select: none;
  }

  :host([shape='square']) {
    border-radius: 0;
  }

  :host([shape='rounded']) {
    border-radius: var(--cs-border-radius-m);
  }

  .icon {
    display: flex;
    align-items: center;
    justify-content: center;
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
  }

  .initials {
    line-height: 1;
    text-transform: uppercase;
  }

  .image {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    overflow: hidden;
    border-radius: inherit;
  }
`;
