const shapes: Record<string, string> = {
  basket: '<path d="M2 10h20l-3 11H5ZM6 10l5-7m7 7-5-7M9 14v3m6-3v3"/>',
  sprig: '<path d="M5 21Q7 14 17 7M9 16Q4 4 21 3Q21 19 9 16ZM6 19Q1 18 2 12Q7 13 6 19Z"/>',
  errand: '<path d="M5 22V3m0 1q4-3 8 0t8 0v10q-4 3-8 0t-8 0"/><path d="m10 8 2 2 4-3"/>',
  map: '<path d="M2 5l6-3 8 3 6-3v17l-6 3-8-3-6 3ZM8 2v17m8-14v17"/>',
  sun: '<circle fill="#ffc35c" cx="12" cy="12" r="5"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2"/>',
  dusk: '<path fill="#ffb447" d="M4 16a8 8 0 1 1 16 0Z"/><path d="M1 16h22M4 19h16m-13 3h10M12 1v3M3 6l2 2m14 0 2-2"/>',
  moon: '<path fill="#fdd779" d="M17 20A10 10 0 0 1 10 2a9 9 0 0 0 10 15Z"/><path d="M18 3v6m-3-3h6"/>',
  coin: '<circle fill="#f7bc46" stroke="#9c5822" cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="7.5" stroke="#ffef94"/><path stroke="#ac671f" fill="#c57e26" d="m12 7 4 5-4 5-4-5Z"/>',
  water:
    '<path stroke="#185676" fill="#74cbe2" d="M12 1C9 7 4 11 4 15a8 8 0 0 0 16 0c0-4-5-8-8-14Z"/><path d="M7 14q-1 3 2 4" stroke="white"/>',
  feed: '<path fill="#e1b878" stroke="#663921" d="M8 7 6 2l6 1 6-1-2 5c8 9 7 15-4 15S0 16 8 7Z"/><path d="M7 7h10M12 19v-4" stroke="#76411e"/><path fill="#668033" stroke="#537333" d="M12 17q-6-1-5-6 6 0 5 6Zm0-2q0-5 5-5 0 5-5 5Z"/>',
  shop: '<path d="M4 10v11h16V10M9 21v-7h6v7M2 8l3-5h14l3 5v2q-2 4-5 0-2 4-5 0-2 4-5 0-3 4-5 0ZM2 8h20M9 3 7 8m8-5 2 5"/>',
  garden:
    '<path d="M12 22V12m0 7Q3 19 2 12q8 0 10 7Zm0 0q9 0 10-7-8 0-10 7Z"/><path d="M12 12c-4 3-8-2-5-5-2-4 3-6 5-3 2-3 7-1 5 3 3 3-1 8-5 5Z"/><circle cx="12" cy="8" r="1.5"/>',
  work: '<path d="M8 11h8c-2 4 5 7 0 11H8c-5-4 2-7 0-11ZM7 17h10M12 11V7M8 2l4 2 4-2q1 6-4 6T8 2ZM10 11Q9 7 3 6q0 5 7 5Zm4 0q1-4 7-5 0 5-7 5Z"/>',
  book: '<path d="M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5q-5-2-10 1v15M5 9h4m-4 4h3m7-4h4m-4 4h3"/>',
  mail: '<rect x="2" y="5" width="20" height="15" rx="2"/><path d="m3 6 9 8 9-8M3 19l6-7m6 0 6 7"/>',
  shelf: '<path d="M2 10h20M2 21h20M4 4v6h6V4Zm10 0v6h6V4ZM5 21v-7h14v7"/>',
  sound:
    '<path d="M9 18V5l12-3v13M9 9l12-3"/><ellipse cx="6" cy="18" rx="3" ry="3"/><ellipse cx="18" cy="15" rx="3" ry="3"/>',
  mute: '<path d="M2 2l20 20M9 18v-7m0-5V5l12-3v13"/><circle cx="6" cy="18" r="3"/>',
  settings:
    '<path d="M3 6h9m5 0h4M3 12h3m5 0h10M3 18h10m5 0h3"/><circle cx="14" cy="6" r="2"/><circle cx="8" cy="12" r="2"/><circle cx="15" cy="18" r="2"/>',
  cut: '<path d="M8 15 20 2M4 2l12 13"/><circle cx="6" cy="18" r="3.5"/><circle cx="18" cy="18" r="3.5"/>',
  photo:
    '<path d="M3 6h5l2-3h4l2 3h5q1 0 1 2v11q0 1-1 1H3q-1 0-1-1V8q0-2 1-2Z"/><circle cx="12" cy="13" r="4"/>',
  well: '<path d="M3 10h18l-3 12H6ZM6 10a6 7 0 1 1 12 0M5 17h14"/>',
  undo: '<path d="M3 11h12a6 6 0 0 1 0 12M8 5l-6 6 6 6"/>',
  close: '<path d="M6 6l12 12M6 18 18 6"/>',
  next: '<path d="M9 5l7 7-7 7"/>',
  rotate: '<path d="M7 7a9 6 0 1 0 10 0M4 4l3 3-2 4M12 3v10"/>',
}
export function icon(id: string) {
  if (!id) return ''
  return (
    '<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">' +
    (shapes[id] ?? '') +
    '</svg>'
  )
}
