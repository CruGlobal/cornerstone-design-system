import { expect, fixture } from '@open-wc/testing';
import { html } from 'lit';
import { axNode, axNodeInTree, axText } from './ax-node.js';
import { isWebkit } from './pointer-utilities.js';

// Client-only: this is a test helper with no server rendering of its own.
describe('ax-node (client-only)', () => {
  it('should read the name and role an engine gives an element', async () => {
    await fixture(html`<div><button id="save">Save</button></div>`);

    expect(await axNode('#save')).to.include({ role: 'button', name: 'Save' });
  });

  // Skipped on WebKit: its `description` field is not the ARIA description, so there is nothing to read.
  (isWebkit ? it.skip : it)('should read the description', async () => {
    await fixture(
      html`<div>
        <button id="delete" aria-describedby="note">Delete</button>
        <p id="note">Undo is gone</p>
      </div>`,
    );

    expect((await axNodeInTree('#delete')).description).to.equal('Undo is gone');
  });

  it('should read an element that is out of the tree as null', async () => {
    await fixture(
      html`<div>
        <p id="gone" hidden>Gone</p>
        <p id="shown">Shown</p>
      </div>`,
    );

    expect(await axNode('#gone')).to.be.null;
    expect(await axNode('#shown')).to.not.be.null;
  });

  it('should throw when nothing matches, rather than reading the whole page', async () => {
    await fixture(html`<div><button>Save</button></div>`);

    let error: unknown;
    try {
      await axNode('#nothing-has-this-id');
    } catch (caught) {
      error = caught;
    }
    expect(String(error)).to.include('No element matches #nothing-has-this-id');
  });

  it('should fail with a clear message when an element that should be in the tree is not', async () => {
    await fixture(html`<div><p id="gone" hidden>Gone</p></div>`);

    let error: unknown;
    try {
      await axNodeInTree('#gone');
    } catch (caught) {
      error = caught;
    }
    expect(String(error)).to.include('#gone has no node in the accessibility tree');
  });

  // Skipped on WebKit: Playwright's snapshot of a generic element, such as this `div`, is empty on Linux WebKit.
  (isWebkit ? it.skip : it)('should read the text an element shows from the leaves beneath it', async () => {
    await fixture(
      html`<div id="text">
        <p>Save <strong>your</strong> work</p>
      </div>`,
    );

    expect(axText(await axNodeInTree('#text'))).to.equal('Save your work');
  });
});
