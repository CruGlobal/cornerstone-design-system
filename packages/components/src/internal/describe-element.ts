const maxLength = 40;

function openingTag(element: Element, attributes: string[]) {
  const written = attributes.flatMap((name) => {
    const value = element.getAttribute(name)?.trim();
    if (!value) {
      return [];
    }
    return `${name}="${value.length > maxLength ? `${value.slice(0, maxLength)}...` : value}"`;
  });
  return `<${[element.localName, ...written].join(' ')}>`;
}

/**
 * Names an element in a console message, by its tag and `id`. One with no `id` gets its class, and the closest element
 * around it that has an `id`.
 *
 * Log this and never the element: a browser keeps every object it logs alive, even with its developer tools closed, and
 * the element keeps the page it was on.
 */
export function describeElement(element: Element): string {
  if (element.id) {
    return openingTag(element, ['id']);
  }

  const ancestor = element.closest('[id]:not([id=""])');
  return openingTag(element, ['class']) + (ancestor ? ` in ${openingTag(ancestor, ['id'])}` : '');
}
