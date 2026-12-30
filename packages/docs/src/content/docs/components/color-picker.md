---
title: Color Picker
category: Forms
hasAnatomy: false
synonyms:
  - color chooser
  - color selector
  - colour picker
  - eyedropper
use-cases:
  - color input
  - hex picker
  - rgb picker
  - hsl picker
description: "Color pickers let users choose a color from a visual palette or by entering a value. They support HEX, RGB, HSL, and HSV formats with optional alpha channel and swatch presets."
contrast: |
  # Read by scripts/check-contrast.js, which checks every ratio and hex colour the site prints.
  [To offer a fully transparent option]
  not measured | #00000000 | the value the transparent swatch sets, not a theme colour
---

```html {.example}
<cs-color-picker label="Select a color"></cs-color-picker>
```

:::info
This component works with standard `<form>` elements. See [form controls](/form-controls) for form submission and client-side validation.
:::

## Examples

### Label

Use the `label` attribute to give the color picker an accessible label. For labels that contain HTML, use the `label` slot instead.

Every field needs a label, even when it doesn't show. To hide one, see [Visually Hidden Input Parts](/utilities/visually-hidden#visually-hidden-input-parts).

```html {.example}
<cs-color-picker label="Brand color"></cs-color-picker>
```

### Hint

Add a descriptive hint with the `hint` attribute. For hints that contain HTML, use the `hint` slot instead.

```html {.example}
<cs-color-picker label="Accent" hint="Pick something with enough contrast to read against white."></cs-color-picker>
```

### Initial Value

Use the `value` attribute to set a starting color. The value's format follows the `format` attribute, but any parsable color (including CSS color names) is accepted as input.

```html {.example}
<cs-color-picker value="#4a90e2" label="Select a color"></cs-color-picker>
```

### Format

Set the color picker's format with the `format` attribute. Valid options are `hex`, `rgb`, `hsl`, and `hsv`. The input still accepts any parsable format regardless of this setting.

To stop people from cycling through formats themselves, add the `without-format-toggle` attribute.

```html {.example}
<div class="cs-grid" style="--cs-grid-min-column-size: 12ch;">
  <cs-color-picker format="hex" value="#4a90e2" label="Pick a hex color"></cs-color-picker>
  <cs-color-picker format="rgb" value="rgb(80, 227, 194)" label="Pick an RGB color"></cs-color-picker>
  <cs-color-picker format="hsl" value="hsl(290, 87%, 47%)" label="Pick an HSL color"></cs-color-picker>
  <cs-color-picker format="hsv" value="hsv(55, 89%, 97%)" label="Pick an HSV color"></cs-color-picker>
</div>
```

### Opacity

Use the `opacity` attribute to add an opacity slider. With opacity enabled, the value is shown as HEXA, RGBA, HSLA, or HSVA to match the `format`.

```html {.example}
<cs-color-picker value="#f5a623ff" opacity label="Select a color"></cs-color-picker>
```

### Uppercase Values

By default, values are lowercase. Add the `uppercase` attribute to display them in uppercase instead.

```html {.example}
<cs-color-picker value="#4a90e2" uppercase label="Select a color"></cs-color-picker>
```

### Swatches

Use the `swatches` attribute to offer preset colors. Any format the picker can parse works (including [CSS color names](https://www.w3schools.com/colors/colors_names.asp)), and each value must be separated by a semicolon (`;`).

```html {.example}
<cs-color-picker
  label="Select a color"
  swatches="
    #d0021b; #f5a623; #f8e71c; #8b572a; #7ed321; #417505; #bd10e0; #9013fe;
    #4a90e2; #50e3c2; #b8e986; #000; #444; #888; #ccc; #fff;
  "
></cs-color-picker>
```

:::info
To give swatches accessible names, set the `swatches` property in JavaScript to an array of `{ color, label }` objects — each `label` becomes that swatch's accessible name instead of the raw color value. (Their appearance is identical, so this isn't a live example.)
:::

```js
const picker = document.querySelector('cs-color-picker');
picker.swatches = [
  { color: '#d0021b', label: 'Red' },
  { color: '#f5a623', label: 'Orange' },
  { color: '#417505', label: 'Green' },
  { color: '#4a90e2', label: 'Blue' },
];
```

To offer a fully transparent option, include the `transparent` keyword as a swatch. It renders with a checkerboard pattern, and selecting it sets the value to black with zero alpha, e.g. `#00000000`.

```html {.example}
<cs-color-picker
  label="Select a color"
  opacity
  swatches="transparent; #d0021b; #f5a623; #f8e71c; #7ed321; #4a90e2; #9013fe; #000;"
></cs-color-picker>
```

:::info
Transparent swatches require the `opacity` attribute. Without it, the alpha channel is discarded and selecting the swatch yields opaque black.
:::

### Swatches From Design Tokens

A swatch can be a design token, written as `var(--cs-name)` or `var(--cs-name, fallback)`, so brand colors don't have to be turned into hex in JavaScript first. Only `--cs-*` custom properties are read; a `var()` of any other custom property is left out. The picker looks the value up on itself each time it opens, so a theme set on any ancestor applies, including a switch between light and dark. Selecting the swatch sets the color it resolved to, in the picker's `format`. The value must resolve to hex, `rgb()`, `hsl()` or a color name. Anything else is left out, including tokens built with `color-mix()`.

```html {.example}
<cs-color-picker
  label="Brand color"
  swatches="
    var(--cs-color-brand-fill-loud); var(--cs-color-brand-fill-normal); var(--cs-color-brand-fill-quiet);
    var(--cs-color-success-fill-loud); var(--cs-color-warning-fill-loud); var(--cs-color-danger-fill-loud);
  "
></cs-color-picker>
```

A `var(--cs-*)` swatch without a label is named after its custom property, so `var(--cs-color-brand-fill-loud)` is announced as "brand fill loud". For a friendlier name, pass a `{ color, label }` object instead.

```js
picker.swatches = [
  { color: 'var(--cs-color-brand-fill-loud)', label: 'Brand' },
  { color: 'var(--cs-color-neutral-fill-loud)', label: 'Neutral' },
];
```

### Placement

Set the `placement` attribute to control where the dropdown opens. The actual position may shift to keep the panel inside the viewport.

```html {.example}
<div class="cs-cluster cs-align-items-baseline">
  <cs-color-picker placement="top-start" label="Select a color"></cs-color-picker>
  <cs-color-picker placement="bottom-end" label="Select a color"></cs-color-picker>
  <cs-color-picker placement="right" label="Select a color"></cs-color-picker>
  <cs-color-picker placement="left" label="Select a color"></cs-color-picker>
</div>
```

### Size

Use the `size` attribute to change the color picker's trigger size.

```html {.example}
<div class="cs-cluster cs-align-items-baseline">
  <cs-color-picker size="xs" label="Extra small"></cs-color-picker>
  <cs-color-picker size="s" label="Small"></cs-color-picker>
  <cs-color-picker size="m" label="Medium"></cs-color-picker>
  <cs-color-picker size="l" label="Large"></cs-color-picker>
  <cs-color-picker size="xl" label="Extra large"></cs-color-picker>
</div>
```

### Disabled

Use the `disabled` attribute to disable a color picker.

```html {.example}
<cs-color-picker disabled label="Select a color"></cs-color-picker>
```

### Applying the Selected Color

The color picker emits an `input` event as the user picks, so you can apply the chosen color to your UI in real time. Here, changing the color themes a preview card.

```html {.example}
<div class="color-apply-demo">
  <div class="color-apply-preview">
    <cs-icon name="palette"></cs-icon>
    <div>
      <strong>Brand preview</strong>
      <p>Pick a color to theme this card in real time.</p>
    </div>
  </div>

  <cs-divider></cs-divider>

  <cs-color-picker label="Accent color" value="#6e40c9"></cs-color-picker>
</div>

<script>
  const demo = document.querySelector('.color-apply-demo');
  const picker = demo.querySelector('cs-color-picker');
  const preview = demo.querySelector('.color-apply-preview');

  picker.addEventListener('input', () => {
    preview.style.setProperty('--accent', picker.value);
  });
</script>

<style>
  .color-apply-demo .color-apply-preview {
    --accent: #6e40c9;
    display: flex;
    align-items: center;
    gap: var(--cs-space-m);
    margin-block-end: var(--cs-space-m);
    padding: var(--cs-space-l);
    border-radius: var(--cs-border-radius-l);
    border-inline-start: 4px solid var(--accent);
    background-color: color-mix(in srgb, var(--accent) 12%, transparent);
  }

  .color-apply-demo .color-apply-preview cs-icon {
    color: var(--accent);
    font-size: 1.5rem;
  }

  .color-apply-demo .color-apply-preview strong {
    color: var(--accent);
  }

  .color-apply-demo .color-apply-preview p {
    margin: var(--cs-space-2xs) 0 0;
  }
</style>
```
