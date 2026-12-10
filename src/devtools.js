// mugitu/devtools: an inspector for the running animations. Filled in by later tasks.
let open = false

export const devtools = {
  open() { open = true },
  close() { open = false },
  toggle() { open = !open },
  get isOpen() { return open },
  list: () => [],
  frame: () => ({}),
  warnings: () => []
}
