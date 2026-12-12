import type { SVGProps } from 'react'

// 24px stroke icons. categories only store the key (e.g. "bin")
const paths = {
  home: 'M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  search: 'M11 4a7 7 0 1 0 0 14a7 7 0 1 0 0-14z M20 20l-3.5-3.5',
  plus: 'M12 5v14M5 12h14',
  user: 'M12 4a4 4 0 1 0 0 8a4 4 0 1 0 0-8z M4 21c0-4 4-6 8-6s8 2 8 6',
  users: 'M9 5a3.5 3.5 0 1 0 0 7a3.5 3.5 0 1 0 0-7z M2.5 20c0-3.5 3-5.5 6.5-5.5s6.5 2 6.5 5.5 M16 5.2a3.5 3.5 0 0 1 0 6.6 M18 14.8c2.2.6 3.5 2.4 3.5 5.2',
  upload: 'M12 16V4 M7 9l5-5 5 5 M4 15v5h16v-5',
  camera:'M4 8h3l2-3h6l2 3h3v11H4z M12 9.5a3.5 3.5 0 1 0 0 7a3.5 3.5 0 1 0 0-7z',
  upvote: 'M12 19V5 M5 12l7-7 7 7',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z M12 9.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5z',
  pin: 'M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z M12 7.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5z',
  chat: 'M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z',
  send: 'M5 12h14 M13 6l6 6-6 6',
  back: 'M15 18l-6-6 6-6',
  close: 'M6 6l12 12M18 6L6 18',
  edit: 'M4 20h4L19 9l-4-4L4 16z M13 7l4 4',
  trash: 'M4 7h16 M9 7V4h6v3 M6 7l1 13h10l1-13',
  lock: 'M6 11h12v10H6z M8 11V8a4 4 0 0 1 8 0v3',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  filter: 'M4 6h16M7 12h10M10 18h4',
  chevronDown: 'M6 9l6 6 6-6',
  dashboard: 'M4 3h6v9H4z M14 3h6v5h-6z M14 12h6v9h-6z M4 16h6v5H4z',
  list: 'M8 6h13M8 12h13M8 18h13 M3 6h.01M3 12h.01M3 18h.01',
  tag: 'M20.6 13.4L13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z M7.5 6a1.5 1.5 0 1 0 0 3a1.5 1.5 0 1 0 0-3z',
  refresh: 'M21 12a9 9 0 0 0-15-6.7L3 8 M3 3v5h5 M3 12a9 9 0 0 0 15 6.7L21 16 M16 16h5v5',
  logout: 'M15 4h4v16h-4 M10 8l-4 4 4 4 M6 12h10',
  alert: 'M12 3l9.5 17h-19z M12 10v4 M12 17h.01',
  leaf: 'M5 19c0-8 6-14 14-14 0 8-6 14-14 14z M5 19l8-8',
  bin: 'M4 7h16 M9 7V4h6v3 M6 7l1 13h10l1-13',
  drain: 'M3 6h18 M6 6v4 M10 6v4 M14 6v4 M18 6v4 M4 14c2.5-1.5 5-1.5 8 0s5.5 1.5 8 0 M4 18c2.5-1.5 5-1.5 8 0s5.5 1.5 8 0',
  box: 'M3 7.5L12 3l9 4.5v9L12 21l-9-4.5z M3 7.5l9 4.5 9-4.5 M12 12v9',
  bottle: 'M10 2h4v3l2 3v13H8V8l2-3z M8 12h8',
  drop: 'M12 3c3 4 6 7.5 6 11a6 6 0 0 1-12 0c0-3.5 3-7 6-11z',
  waves: 'M3 9c2-2 4-2 6 0s4 2 6 0 4-2 6 0 M3 15c2-2 4-2 6 0s4 2 6 0 4-2 6 0',
  cloud: 'M7 18a4 4 0 0 1-.5-8A5.5 5.5 0 0 1 17 9a4.5 4.5 0 0 1 .5 9z',
  flame: 'M12 3c1 4 5 5.5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-3.5 2.5-5 .5 2 1.5 2.5 2.5 2.5 0-2.5-1-5 0-7.5z',
  tree: 'M12 22v-6 M12 3l6 8h-3l4 5H5l4-5H6z',
  bulb: 'M9 18h6 M10 21h4 M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z',
} as const

export type IconName = keyof typeof paths

// icons you can pick for a category
export const categoryIcons: IconName[] = [
  'bin', 'drain', 'box', 'bottle', 'drop', 'waves', 'cloud', 'flame', 'tree', 'bulb', 'leaf',
]

export function isIconName(value: string): value is IconName {
  return value in paths
}

interface IconProps extends Omit<SVGProps<SVGSVGElement>, 'name' | 'stroke'> {
  name: IconName | string
  size?: number
  stroke?: number
}

export function Icon({ name, size = 20, stroke = 1.9, ...rest }: IconProps) {
  const d = isIconName(name) ? paths[name] : paths.leaf
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
      {...rest}
    >
      <path d={d} />
    </svg>
  )
}
