import type { ReactiveController, ReactiveControllerHost } from 'lit';

/** A relationship another Cornerstone component can add to a control's role element. */
export type AriaRelation = 'aria-describedby' | 'aria-labelledby';

/** A state another Cornerstone component can set on a control's role element. */
export type AriaState = 'aria-expanded' | 'aria-haspopup' | 'aria-posinset' | 'aria-setsize';

const reflectedProperty = {
  'aria-describedby': 'ariaDescribedByElements',
  'aria-labelledby': 'ariaLabelledByElements',
} as const;

/**
 * @internal
 *
 * How one Cornerstone component puts ARIA on another's role element. A control whose host wraps the element that
 * owns its role implements it, so no other component writes ARIA on that host or reaches into its shadow root. ARIA
 * on a wrapper host lands on a generic element and never reaches the control (#230).
 */
export interface AriaContract {
  /** Adds an element to a relationship on the role element, after any the control already has. */
  addAriaRelation(relation: AriaRelation, element: Element): void;

  /** Removes an element added with `addAriaRelation()`. */
  removeAriaRelation(relation: AriaRelation, element: Element): void;

  /** Sets a state on the role element, or removes it when `value` is `null`. */
  setAriaState(state: AriaState, value: string | null): void;
}

/**
 * @internal Whether an element implements all of `AriaContract` now. A `cs-*` element has no methods until it is
 * defined. `cs-dropdown-item` takes only `setAriaState` from its dropdown, so it is not one.
 */
export function hasAriaContract(element: Element): element is Element & AriaContract {
  return 'addAriaRelation' in element && 'removeAriaRelation' in element && 'setAriaState' in element;
}

/**
 * @internal
 *
 * Resolves to an element's ARIA contract, or `null` when it has none. A `cs-*` element is waited on until it is
 * defined, since until then it has no methods to find.
 */
export async function ariaContractOf(element: Element): Promise<AriaContract | null> {
  if (element.localName.startsWith('cs-')) {
    await customElements.whenDefined(element.localName);
  }

  return hasAriaContract(element) ? element : null;
}

/**
 * @internal
 *
 * Keeps what other components set through `AriaContract` and, after every update, makes the control's role element
 * match it, writing only what differs and removing a state set to `null`. So it survives a render that replaces that
 * element, as `cs-button`'s does when `href` toggles.
 *
 * Relationships use ARIA element reflection, because an ID reference cannot leave the shadow root the role element
 * sits in. Setting a reflected property empties the matching content attribute, so the control's own references
 * (`ownElements`) go first in the same list. A relationship nothing has used is left alone.
 */
export class AriaContractController implements ReactiveController {
  private readonly relations = new Map<AriaRelation, Element[]>();
  private readonly states = new Map<AriaState, string | null>();

  constructor(
    private readonly host: ReactiveControllerHost,
    private readonly roleElement: () => Element | null | undefined,
    private readonly ownElements: (relation: AriaRelation) => Element[] = () => [],
  ) {
    host.addController(this);
  }

  addRelation(relation: AriaRelation, element: Element) {
    const elements = this.relations.get(relation) ?? [];
    if (!elements.includes(element)) {
      this.relations.set(relation, [...elements, element]);
      this.host.requestUpdate();
    }
  }

  removeRelation(relation: AriaRelation, element: Element) {
    const elements = this.relations.get(relation) ?? [];
    if (elements.includes(element)) {
      this.relations.set(
        relation,
        elements.filter((item) => item !== element),
      );
      this.host.requestUpdate();
    }
  }

  setState(state: AriaState, value: string | null) {
    if (this.states.get(state) !== value) {
      this.states.set(state, value);
      this.host.requestUpdate();
    }
  }

  // Writes only what differs from the role element, so an update that changed none of it, such as a keystroke in
  // `cs-input`, mutates nothing a screen reader could hear as a new description.
  hostUpdated() {
    const target = this.roleElement();
    if (!target) {
      return;
    }

    for (const [state, value] of this.states) {
      if (target.getAttribute(state) === value) {
        continue;
      }

      if (value === null) {
        target.removeAttribute(state);
      } else {
        target.setAttribute(state, value);
      }
    }

    for (const [relation, elements] of this.relations) {
      const property = reflectedProperty[relation];
      const all = [...this.ownElements(relation), ...elements];
      const current = target[property] ?? [];

      if (all.length === 0) {
        if (target.hasAttribute(relation)) {
          target[property] = null;
        }
      } else if (current.length !== all.length || current.some((element, index) => element !== all[index])) {
        target[property] = all;
      }
    }
  }
}
