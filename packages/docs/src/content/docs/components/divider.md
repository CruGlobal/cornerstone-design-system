---
title: Divider
category: Layout
synonyms:
  - separator
  - rule
  - line
  - hr
  - horizontal rule
use-cases:
  - section divider
  - content separator
  - visual break
description: "Dividers visually separate or group adjacent elements with a horizontal or vertical line. Use them to establish rhythm and hierarchy within menus, toolbars, and layouts."
---

```html {.example}
<cs-divider></cs-divider>
```

## Examples

### Width

Use the `--cs-divider-width` custom property to change the width of the divider.

```html {.example}
<cs-divider style="--cs-divider-width: 4px;"></cs-divider>
```

### Color

Use the `--cs-divider-color` custom property to change the color of the divider.

```html {.example}
<cs-divider style="--cs-divider-color: var(--cs-color-brand-fill-loud);"></cs-divider>
```

### Spacing

Use the `--cs-divider-spacing` custom property to change the amount of space between the divider and its neighboring elements.

```html {.example}
<div class="cs-text-center">
  Above
  <cs-divider style="--cs-divider-spacing: 2rem;"></cs-divider>
  Below
</div>
```

As a direct child of a layout utility such as `cs-stack` or `cs-cluster`, `--cs-divider-spacing` has no effect and the container's gap sets the space instead. These utilities set the margins of their children to zero, the divider included, so the gap is the only space between items. Add a [`cs-gap-*`](/utilities/gap) class to the container to change it.

```html {.example}
<div class="cs-stack cs-gap-xl cs-text-center">
  Above
  <cs-divider></cs-divider>
  Below
</div>
```

### Orientation

The default orientation for dividers is `horizontal`. Set the `orientation` attribute to `vertical` to draw a vertical divider. In a row of a [Flexbox](https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/CSS_layout/Flexbox) or [CSS Grid](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/grid) container, the divider spans the full height of the row.

```html {.example}
<div class="cs-cluster">
  First
  <cs-divider orientation="vertical"></cs-divider>
  Middle
  <cs-divider orientation="vertical"></cs-divider>
  Last
</div>
```

A vertical divider is at least one line of text tall. To make it shorter than its row, set its `height` to a length such as `2rem`, and set `min-height: 0` as well to go below one line. In a Flexbox row, a percentage height only works when the row has a set height. A divider with its own height does not follow the row's `align-items`, so give it the alignment yourself, for example with the `cs-align-self-center` class.

```html {.example}
<div class="cs-cluster">
  <div style="block-size: 5rem; display: grid; place-items: center;">Tall</div>
  <cs-divider orientation="vertical" class="cs-align-self-center" style="height: 2rem;"></cs-divider>
  Short
</div>
```

In a Flexbox column, a vertical divider is one line tall and spans the column's width, with its line at the start. Outside a layout utility such as `cs-stack`, the divider's spacing moves the line in from the edge by default; set `--cs-divider-spacing` to `0` to put it on the edge. Add `flex: 1` to make it fill the space left between its siblings, and `cs-align-self-center` to center the line.

:::info
Outside Flexbox or CSS Grid, a vertical divider is one line tall unless you set a `height` on it.
:::

### Dropdown Dividers

Use dividers in [dropdowns](/components/dropdown) to visually group dropdown items.

```html {.example}
<cs-dropdown style="max-width: 200px;">
  <cs-button appearance="filled" slot="trigger" with-caret>Menu</cs-button>
  <cs-dropdown-item value="1">Option 1</cs-dropdown-item>
  <cs-dropdown-item value="2">Option 2</cs-dropdown-item>
  <cs-dropdown-item value="3">Option 3</cs-dropdown-item>
  <cs-divider></cs-divider>
  <cs-dropdown-item value="4">Option 4</cs-dropdown-item>
  <cs-dropdown-item value="5">Option 5</cs-dropdown-item>
  <cs-dropdown-item value="6">Option 6</cs-dropdown-item>
</cs-dropdown>
```
