import { css } from 'lit';

export default css`
  :host {
    display: block;
    background-color: var(--cs-color-surface-default);
    box-sizing: border-box;
    min-height: 100%;
    --_banner-top: var(--cs-page-banner-height, 0px);
    --_header-top: var(--cs-page-header-height, 0px);
    --_subheader-top: var(--cs-page-subheader-height, 0px);
  }

  slot[name]:not([name='skip-to-content'], [name='navigation-toggle'], [name='navigation-toggle-icon'])::slotted(*) {
    display: flex;
    background-color: var(--cs-color-surface-default);
  }

  ::slotted([slot='banner']) {
    align-items: center;
    justify-content: center;
    gap: var(--cs-space-m);
    padding: var(--cs-space-xs) var(--cs-space-m);
  }

  ::slotted([slot='header']) {
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: var(--cs-space-m);
    padding: var(--cs-space-m);
    flex: auto;
  }

  ::slotted([slot='subheader']) {
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: var(--cs-space-m);
    padding: var(--cs-space-xs) var(--cs-space-m);
  }

  /*
   * The nine navigation wrapper slots, by exact name. A substring match on "navigation" also catches
   * navigation-toggle and navigation-toggle-icon, which hold a button and an icon, not a wrapper.
   */
  ::slotted([slot='navigation-header']),
  ::slotted([slot='navigation']),
  ::slotted([slot='navigation-footer']),
  ::slotted([slot='desktop-navigation-header']),
  ::slotted([slot='desktop-navigation']),
  ::slotted([slot='desktop-navigation-footer']),
  ::slotted([slot='mobile-navigation-header']),
  ::slotted([slot='mobile-navigation']),
  ::slotted([slot='mobile-navigation-footer']),
  ::slotted([slot='menu']),
  ::slotted([slot='aside']) {
    flex-direction: column;
    gap: var(--cs-space-m);
    padding: var(--cs-space-m);
  }

  ::slotted([slot='main-header']) {
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: var(--cs-space-m);
    padding: var(--cs-space-m) var(--cs-space-3xl);
  }

  slot:not([name]) {
    /* See #331 */
    &::slotted(main),
    &::slotted(section) {
      padding: var(--cs-space-3xl);
    }
  }

  ::slotted([slot='main-footer']),
  ::slotted([slot='footer']) {
    align-items: start;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: var(--cs-space-m);
    padding: var(--cs-space-3xl);
  }

  :host([disable-sticky~='banner']) {
    --_banner-top: 0px;
  }
  :host([disable-sticky~='header']) {
    --_header-top: 0px;
  }
  :host([disable-sticky~='subheader']) {
    --_subheader-top: 0px;
  }

  /* Nothing else depends on subheader-height. */
  :host([disable-sticky~='subheader']) {
  }
  :host([disable-sticky~='aside']) [part~='aside'],
  :host([disable-sticky~='menu']) [part~='menu'] {
    height: unset;
    max-height: unset;
  }

  :host([disable-sticky~='banner']) [part~='banner'],
  :host([disable-sticky~='header']) [part~='header'],
  :host([disable-sticky~='subheader']) [part~='subheader'],
  :host([disable-sticky~='aside']) [part~='aside'],
  :host([disable-sticky~='menu']) [part~='menu'] {
    position: static;
    overflow: unset;
    z-index: unset;
  }

  :host([disable-sticky~='aside']) [part~='aside'],
  :host([disable-sticky~='menu']) [part~='menu'] {
    height: auto;
    max-height: auto;
  }

  [part~='page'] {
    min-height: 100dvh;
    display: grid;
    grid-template-rows: repeat(3, minmax(0, auto)) minmax(0, 1fr) minmax(0, auto);
    grid-template-columns: 100%;
    width: 100%;
    grid-template-areas:
      'banner'
      'header'
      'subheader'
      'body'
      'footer';
  }

  /* Grid areas */
  [part~='banner'] {
    grid-area: banner;
  }
  [part~='header'] {
    grid-area: header;
  }
  [part~='subheader'] {
    grid-area: subheader;
  }
  [part~='menu'] {
    grid-area: menu;
  }
  [part~='body'] {
    grid-area: body;
  }
  [part~='main'] {
    grid-area: main;
  }
  [part~='aside'] {
    grid-area: aside;
  }
  [part~='footer'] {
    grid-area: footer;
  }

  /* Z-indexes */
  [part~='banner'],
  [part~='header'],
  [part~='subheader'] {
    position: sticky;
    z-index: 5;
  }
  [part~='banner'] {
    top: 0px;
  }
  [part~='header'] {
    top: var(--_banner-top);

    /** Make the header flex so that you don't unexpectedly have the default toggle button appearing above a slotted div because block elements are fun. */
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
  }
  [part~='subheader'] {
    top: calc(var(--_header-top) + var(--_banner-top));
  }
  [part~='body'] {
    display: grid;
    min-height: 100%;
    align-items: start;
    grid-template-columns:
      minmax(0, var(--cs-page-menu-width, auto))
      minmax(0, var(--cs-page-main-width, 1fr))
      minmax(0, var(--cs-page-aside-width, auto));
    grid-template-rows: minmax(0, 1fr);
    grid-template-areas: 'menu main aside';
  }
  [part~='main'] {
    display: grid;
    min-height: 100%;
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: minmax(0, auto) minmax(0, 1fr) minmax(0, auto);
    grid-template-areas:
      'main-header'
      'main-content'
      'main-footer';
  }
  [part~='main-header'] {
    grid-area: main-header;
  }
  [part~='main-content'] {
    grid-area: main-content;
  }
  [part~='main-footer'] {
    grid-area: main-footer;
  }

  /*
   * Matched on the part, not a class. This rule used to select .skip-to-content, and the element render() emits
   * carries part="skip-to-content" with class="cs-visually-hidden" -- never that class -- so none of this had
   * ever applied, for any consumer. The link still worked, because the visually-hidden utility reveals it on
   * focus, but it revealed as unstyled UA-default link text in the top-left corner, over the page content,
   * instead of the panel described below.
   */
  [part~='skip-to-content'] {
    position: absolute;
    top: var(--cs-space-m);
    left: var(--cs-space-m);
    z-index: 6;
    border-radius: var(--cs-border-radius-m);
    background-color: var(--cs-color-surface-default);
    color: var(--cs-color-text-link);
    text-decoration: none;
    padding: var(--cs-space-s) var(--cs-space-m);
    box-shadow: var(--cs-shadow-l);
    outline: var(--cs-focus-ring);
    outline-offset: var(--cs-focus-ring-offset);
  }

  [part~='menu'],
  [part~='aside'] {
    position: sticky;
    top: calc(var(--_banner-top) + var(--_header-top) + var(--_subheader-top));
    z-index: 4;
    min-height: 0;
    /** Allows the menu / aside to always be 100% of the height of the main content area */
    align-self: stretch;
    max-height: calc(100dvh - var(--_header-top) - var(--_banner-top) - var(--_subheader-top));
    overflow: auto;
  }

  [part~='navigation'] {
    /*
     * min-height, not height. The menu is a scroll container, and this element holds its scrolling content. At
     * height: 100% the box is pinned to the scroller's visible height and a long navigation overflows it instead of
     * growing it, so any padding on this element or on what it slots renders at that edge — mid-scroll — rather
     * than after the last item. min-height keeps a short navigation filling the column, which is what the 1fr row
     * below is for, while letting a long one grow.
     */
    min-height: 100%;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: minmax(0, auto) minmax(0, 1fr) minmax(0, auto);
  }

  /*
   * The sidebar is not shown on mobile. The shared navigation slots leave it for the drawer there, but the
   * desktop-navigation-* slots are always rendered inside it, so their content stays put and has to be hidden with
   * it. Keyed on the view attribute so it follows the page's own width, and so it outranks the display: grid above.
   * The media query in page.mobile.styles.ts has the same specificity as that rule. In client rendering it comes
   * earlier in the cascade and loses. On a server-rendered page it comes later and wins, which hides the sidebar
   * before hydration sets view, so keep both.
   */
  :host([view='mobile']) [part~='navigation'] {
    display: none;
  }

  [part~='drawer']::part(dialog) {
    background-color: var(--cs-color-surface-default);
  }

  /* Set these on the slot because we don't always control the navigation-toggle since that may be slotted. */
  slot[name~='navigation-toggle'],
  :host([disable-navigation-toggle]) slot[name~='navigation-toggle'] {
    display: none;
  }

  /* Sometimes the media query in the viewport is stubborn in iframes. This is an extra check to make it behave properly. */
  :host(:not([disable-navigation-toggle])[view='mobile']) slot[name~='navigation-toggle'] {
    display: contents;
  }

  [part~='navigation-toggle'] {
    /* Use only a margin-inline-start because the slotted header is expected to have default padding
        so it looks really awkward if this sets a margin-inline-end and the slotted header has a padding-inline-start. */
    margin-inline-start: var(--cs-space-m);
  }
`;
