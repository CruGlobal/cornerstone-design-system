import { css } from 'lit';

export default css`
  :host {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    position: relative;
    width: var(--cs-avatar-size, 3rem);
    height: var(--cs-avatar-size, 3rem);
    color: var(--cs-color-neutral-on-normal);
    font: inherit;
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

  /*
   * Not on :host, where an em in --cs-avatar-size would be measured against this smaller text instead of the text
   * around the avatar.
   */
  .icon,
  .initials {
    font-size: calc(var(--cs-avatar-size, 3rem) * 0.4);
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
