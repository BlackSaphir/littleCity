type Props<K extends keyof HTMLElementTagNameMap> = Partial<
  Omit<HTMLElementTagNameMap[K], 'style' | 'dataset'>
> & { attrs?: Record<string, string>; data?: Record<string, string> }

/** Creates an element. Text children are always inserted as plain text. */
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Props<K> = {},
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const { attrs, data, ...rest } = props
  const element = document.createElement(tag)
  Object.assign(element, rest)
  for (const [name, value] of Object.entries(attrs ?? {})) element.setAttribute(name, value)
  Object.assign(element.dataset, data)
  element.append(...children)
  return element
}

const SVG = 'http://www.w3.org/2000/svg'

export function svg(tag: string, attrs: Record<string, string>, ...children: Node[]): SVGElement {
  const element = document.createElementNS(SVG, tag)
  for (const [name, value] of Object.entries(attrs)) element.setAttribute(name, value)
  element.append(...children)
  return element
}
