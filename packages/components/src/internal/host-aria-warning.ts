import { isServer, type LitElement, type ReactiveController } from 'lit';
import { hasAriaContract } from './aria-contract.js';
import { describeElement } from './describe-element.js';

// The accessibility page lists these for app developers, so change it with this list. The docs package's
// `test:host-aria` compares the two.
const warnedAttributes = [
  'aria-controls',
  'aria-current',
  'aria-describedby',
  'aria-description',
  'aria-disabled',
  'aria-expanded',
  'aria-haspopup',
  'aria-label',
  'aria-labelledby',
  'aria-pressed',
  'role',
];

const unsupported = 'This is not supported yet, so open an issue if you need it.';

/** The values Cornerstone itself writes on a wrapper host, which are not the app's to fix. */
const libraryValues = new WeakMap<Element, Map<string, string>>();

/**
 * @internal
 *
 * Call before a component writes ARIA on another component's wrapper host, so the host does not warn about it. Only
 * that value is let through: an app's own value still warns. `cs-tooltip` calls it for a wrapper the app gave a role.
 * `cs-breadcrumb` calls it only until `cs-breadcrumb-item` has a `current` property (UIUX-213).
 */
export function allowLibraryAria(element: Element, attribute: string, value: string) {
  const values = libraryValues.get(element) ?? new Map<string, string>();
  libraryValues.set(element, values.set(attribute, value));
}

/** Logs a console warning for ARIA on a host that wraps the element owning its role, where it never reaches the control
 * (#230). It checks the first markup and later changes, and warns once for each attribute on each element.
 * `aria-hidden` and the live-region attributes mean the same on the wrapper, so they are not watched.
 */
class HostAriaWarningController implements ReactiveController {
  private readonly warned = new Set<string>();
  private observer?: MutationObserver;

  constructor(
    private readonly host: LitElement,
    private readonly naming?: string,
  ) {
    host.addController(this);
  }

  hostConnected() {
    // A server render can be set to connect components, and it has no MutationObserver. The browser logs the same
    // warning when the element connects there.
    if (isServer) {
      return;
    }

    this.observer ??= new MutationObserver(() => this.check());
    this.observer.observe(this.host, { attributeFilter: warnedAttributes });
    this.check();
  }

  hostDisconnected() {
    this.observer?.disconnect();
  }

  private check() {
    for (const attribute of warnedAttributes) {
      const value = this.host.getAttribute(attribute);
      if (value === null || this.warned.has(attribute) || libraryValues.get(this.host)?.get(attribute) === value) {
        continue;
      }

      this.warned.add(attribute);
      console.warn(
        `<${this.host.localName}> does not apply ${attribute} from its host element to the control inside it. ` +
          `${this.replacementFor(attribute)} Found on: ${describeElement(this.host)}`,
      );
    }
  }

  // Each answer names only what this component really has, read from the element itself.
  private replacementFor(attribute: string) {
    const host = this.host;
    switch (attribute) {
      case 'aria-label':
      case 'aria-labelledby':
        if (this.naming) {
          return this.naming;
        }
        if (!('label' in host)) {
          return (
            'Name it with its content: text, a slotted <cs-icon> or <cs-avatar> with a label, or visually ' +
            'hidden text.'
          );
        }
        // Only a form control has both.
        return 'hint' in host
          ? 'Use the label attribute or slot, with class="cs-visually-hidden-label" if the label must not show.'
          : 'Use the label attribute.';
      case 'aria-describedby':
      case 'aria-description': {
        const ways = [
          ...('hint' in host ? ['the hint attribute or slot'] : []),
          ...(hasAriaContract(host) ? ['a <cs-tooltip>'] : []),
        ];
        return ways.length > 0 ? `Use ${ways.join(' or ')}.` : unsupported;
      }
      case 'aria-expanded':
      case 'aria-haspopup':
        return (
          'For a menu, use <cs-dropdown> with a <cs-button> in its trigger slot, which sets it for you. For anything ' +
          'else, this is not supported yet, so open an issue if you need it.'
        );
      case 'aria-disabled':
        return 'disabled' in host ? 'Use the disabled attribute.' : unsupported;
      case 'aria-pressed':
        return 'pressed' in host ? 'Use the pressed attribute.' : unsupported;
      case 'role':
        return 'A role applies to the wrapper and never reaches the control. Remove it if you meant it for the control.';
      default:
        // `aria-controls` and `aria-current` have no way in yet.
        return unsupported;
    }
  }
}

/**
 * @internal
 *
 * The one line a component whose host wraps the element owning its role adds, above its class, to warn about ARIA
 * left on that host. A component whose host owns its role must not use it. `naming` replaces the advice for
 * `aria-label` and `aria-labelledby`, for a component that is not named by a `label` property or by its content.
 */
export function warnsOnHostAria(naming?: string) {
  return (component: typeof LitElement) => {
    component.addInitializer((host) => new HostAriaWarningController(host as LitElement, naming));
  };
}
