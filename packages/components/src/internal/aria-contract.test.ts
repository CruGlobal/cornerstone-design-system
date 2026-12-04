import { expect, fixture } from '@open-wc/testing';
import type { ReactiveController, ReactiveControllerHost } from 'lit';
import { html } from 'lit';
import type CsButton from '../components/button/button.js';
import { type AriaRelation, AriaContractController, ariaContractOf, hasAriaContract } from './aria-contract.js';
import { axNodeInTree } from './test/ax-node.js';
import { fixtures } from './test/fixture.js';

/** A stand-in for a Lit host. It counts the updates the controller asks for, and `update()` runs what Lit would. */
class TestHost implements ReactiveControllerHost {
  readonly controllers: ReactiveController[] = [];
  readonly updateComplete = Promise.resolve(true);
  updateRequests = 0;

  addController(controller: ReactiveController) {
    this.controllers.push(controller);
  }

  removeController(controller: ReactiveController) {
    const index = this.controllers.indexOf(controller);
    if (index !== -1) {
      this.controllers.splice(index, 1);
    }
  }

  requestUpdate() {
    this.updateRequests++;
  }

  update() {
    this.controllers.forEach((controller) => controller.hostUpdated?.());
  }
}

interface Setup {
  host: TestHost;
  controller: AriaContractController;
  role: HTMLButtonElement;
  own: HTMLElement;
  tip: HTMLElement;
  other: HTMLElement;
}

/** A role element with a reference of its own, two elements to relate to it, and a controller writing on it. */
async function setup(
  ownElements: (relation: AriaRelation, own: HTMLElement) => Element[] = () => [],
  roleElement: (role: HTMLButtonElement) => Element | null = (role) => role,
): Promise<Setup> {
  const el = await fixture<HTMLDivElement>(html`
    <div>
      <button id="role" aria-describedby="own">Save</button>
      <p id="own">Saved to your account</p>
      <p id="tip">Save your work</p>
      <p id="other">Keyboard shortcut S</p>
    </div>
  `);
  const role = el.querySelector<HTMLButtonElement>('#role')!;
  const own = el.querySelector<HTMLElement>('#own')!;
  const host = new TestHost();
  const controller = new AriaContractController(
    host,
    () => roleElement(role),
    (relation) => ownElements(relation, own),
  );

  return { host, controller, role, own, tip: el.querySelector('#tip')!, other: el.querySelector('#other')! };
}

let lateTagCount = 0;

/** A `cs-*` tag nothing has defined yet. Unique, since a retried test runs in the same registry. */
function lateTag() {
  lateTagCount++;
  return `cs-aria-contract-late-${lateTagCount}`;
}

describe('AriaContractController', () => {
  it('should set a state, and remove it when the value is null', async () => {
    const { host, controller, role } = await setup();

    controller.setState('aria-expanded', 'true');
    host.update();
    expect(role.getAttribute('aria-expanded')).to.equal('true');

    controller.setState('aria-expanded', null);
    host.update();
    expect(role.hasAttribute('aria-expanded')).to.be.false;
  });

  it('should ask for an update only when a state or relation changes', async () => {
    const { host, controller, tip } = await setup();

    controller.setState('aria-haspopup', 'menu');
    controller.setState('aria-haspopup', 'menu');
    controller.addRelation('aria-describedby', tip);
    controller.addRelation('aria-describedby', tip);
    expect(host.updateRequests).to.equal(2);

    controller.removeRelation('aria-describedby', tip);
    controller.removeRelation('aria-describedby', tip);
    expect(host.updateRequests).to.equal(3);
  });

  it('should name the role element through aria-labelledby', async () => {
    const { host, controller, role, tip } = await setup();

    controller.addRelation('aria-labelledby', tip);
    host.update();

    expect(role.ariaLabelledByElements ?? []).to.have.ordered.members([tip]);
    expect((await axNodeInTree('#role')).name).to.equal('Save your work');
  });

  it("should put the control's own elements first, in the order added after them", async () => {
    const { host, controller, role, own, tip, other } = await setup((relation, ownElement) =>
      relation === 'aria-describedby' ? [ownElement] : [],
    );

    controller.addRelation('aria-describedby', tip);
    controller.addRelation('aria-describedby', other);
    host.update();

    expect(role.ariaDescribedByElements ?? []).to.have.ordered.members([own, tip, other]);
  });

  it('should keep only the own elements, or remove the relationship, once the last added element goes', async () => {
    const withOwn = await setup((relation, ownElement) => (relation === 'aria-describedby' ? [ownElement] : []));
    withOwn.controller.addRelation('aria-describedby', withOwn.tip);
    withOwn.host.update();
    withOwn.controller.removeRelation('aria-describedby', withOwn.tip);
    withOwn.host.update();
    expect(withOwn.role.ariaDescribedByElements ?? []).to.have.ordered.members([withOwn.own]);

    const withoutOwn = await setup();
    withoutOwn.controller.addRelation('aria-describedby', withoutOwn.tip);
    withoutOwn.host.update();
    withoutOwn.controller.removeRelation('aria-describedby', withoutOwn.tip);
    withoutOwn.host.update();
    expect(withoutOwn.role.hasAttribute('aria-describedby')).to.be.false;
    expect(withoutOwn.role.ariaDescribedByElements ?? []).to.be.empty;
  });

  it('should leave a relationship nothing has used alone', async () => {
    const { host, controller, role } = await setup();

    controller.setState('aria-expanded', 'false');
    host.update();

    expect(role.getAttribute('aria-describedby')).to.equal('own');
  });

  it('should write nothing on an update that changed none of its values', async () => {
    const { host, controller, role, tip } = await setup((relation, ownElement) =>
      relation === 'aria-describedby' ? [ownElement] : [],
    );
    controller.setState('aria-expanded', 'false');
    controller.addRelation('aria-describedby', tip);
    host.update();

    const observer = new MutationObserver(() => {});
    observer.observe(role, { attributes: true });
    host.update();
    host.update();
    const mutated = observer.takeRecords().map((record) => record.attributeName);
    observer.disconnect();

    expect(mutated).to.be.empty;
  });

  it('should rewrite a value the role element lost', async () => {
    const { host, controller, role, tip } = await setup();
    controller.setState('aria-expanded', 'false');
    controller.addRelation('aria-describedby', tip);
    host.update();

    // As a render does when it sets these attributes itself.
    role.setAttribute('aria-expanded', 'true');
    role.setAttribute('aria-describedby', 'own');
    host.update();

    expect(role.getAttribute('aria-expanded')).to.equal('false');
    expect(role.ariaDescribedByElements ?? []).to.have.ordered.members([tip]);
  });

  it('should wait for a role element, and write everything once there is one', async () => {
    let rendered = false;
    const { host, controller, role, tip } = await setup(undefined, (roleElement) => (rendered ? roleElement : null));

    controller.setState('aria-expanded', 'false');
    controller.addRelation('aria-describedby', tip);
    host.update();
    expect(role.hasAttribute('aria-expanded')).to.be.false;

    rendered = true;
    host.update();
    expect(role.getAttribute('aria-expanded')).to.equal('false');
    expect(role.ariaDescribedByElements ?? []).to.have.ordered.members([tip]);
  });
});

describe('hasAriaContract() and ariaContractOf()', () => {
  it('should find a contract only where all three methods are', async () => {
    const el = await fixture<HTMLDivElement>(html`
      <div>
        <cs-button>Save</cs-button>
        <cs-dropdown-item>Item</cs-dropdown-item>
        <button>Native</button>
      </div>
    `);
    const partial = Object.assign(document.createElement('div'), {
      addAriaRelation() {},
      setAriaState() {},
    });

    expect(hasAriaContract(el.querySelector('cs-button')!)).to.be.true;
    // Takes only setAriaState from its dropdown, so a tooltip uses the plain aria-describedby path on it.
    expect(hasAriaContract(el.querySelector('cs-dropdown-item')!)).to.be.false;
    expect(hasAriaContract(el.querySelector('button')!)).to.be.false;
    expect(hasAriaContract(partial)).to.be.false;
    expect(await ariaContractOf(el.querySelector('button')!)).to.be.null;
  });

  it('should wait for a cs-* element to be defined before looking for its contract', async () => {
    const withContract = lateTag();
    const withoutContract = lateTag();
    const el = await fixture<HTMLDivElement>(html`<div></div>`);
    const late = el.appendChild(document.createElement(withContract));
    const plain = el.appendChild(document.createElement(withoutContract));

    const found = ariaContractOf(late);
    const notFound = ariaContractOf(plain);

    customElements.define(
      withContract,
      class extends HTMLElement {
        addAriaRelation() {}
        removeAriaRelation() {}
        setAriaState() {}
      },
    );
    customElements.define(withoutContract, class extends HTMLElement {});

    expect(await found).to.equal(late);
    expect(await notFound).to.be.null;
  });
});

describe('<cs-button> through its ARIA contract', () => {
  for (const fixtureFn of fixtures) {
    describe(`with "${fixtureFn.type}" rendering`, () => {
      it('should carry its states and relations across the swap between <button> and <a>', async () => {
        const el = await fixtureFn<HTMLDivElement>(html`
          <div>
            <cs-button id="save">Save</cs-button>
            <p id="tip">Save your work</p>
          </div>
        `);
        const button = el.querySelector<CsButton>('cs-button')!;
        const tip = el.querySelector<HTMLElement>('#tip')!;
        const roleElement = () => button.shadowRoot!.querySelector<HTMLElement>('[part~="button"]')!;

        button.addAriaRelation('aria-describedby', tip);
        button.setAriaState('aria-expanded', 'false');
        await button.updateComplete;

        const expectCarried = (localName: string) => {
          expect(roleElement().localName).to.equal(localName);
          expect(roleElement().ariaDescribedByElements ?? []).to.have.ordered.members([tip]);
          expect(roleElement().getAttribute('aria-expanded')).to.equal('false');
          expect(button.hasAttribute('aria-describedby')).to.be.false;
          expect(button.hasAttribute('aria-expanded')).to.be.false;
        };

        expectCarried('button');

        button.href = 'https://example.com/';
        await button.updateComplete;
        expectCarried('a');

        button.removeAttribute('href');
        await button.updateComplete;
        expectCarried('button');
      });
    });
  }
});
