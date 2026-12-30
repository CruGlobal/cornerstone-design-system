import { expect } from '@open-wc/testing';
import { describeElement } from './describe-element.js';

function describeTarget(markup: string) {
  const parent = document.createElement('div');
  parent.innerHTML = markup;
  return describeElement(parent.querySelector('[data-target]')!);
}

// Plain elements, so there is no render mode to repeat this in.
describe('describeElement', () => {
  it('names an element by its tag and id alone', () => {
    expect(describeTarget('<p id="outer"><b data-target id="save" class="x" title="y">Text</b></p>')).to.equal(
      '<b id="save">',
    );
  });

  it('gives the class and the closest id around an element with no id', () => {
    expect(describeTarget('<p id="far"><i id="near"><b data-target class="x y">Text</b></i></p>')).to.equal(
      '<b class="x y"> in <i id="near">',
    );
  });

  it('leaves out what is missing or empty', () => {
    expect(describeTarget('<b data-target>Text</b>')).to.equal('<b>');
    expect(describeTarget('<p id=""><b data-target id="" class="">Text</b></p>')).to.equal('<b>');
  });

  it('cuts a long value short', () => {
    const fits = 'x'.repeat(40);
    expect(describeTarget(`<b data-target class="${fits}"></b>`)).to.equal(`<b class="${fits}">`);
    expect(describeTarget(`<b data-target id="${fits}y"></b>`)).to.equal(`<b id="${fits}...">`);
  });
});
