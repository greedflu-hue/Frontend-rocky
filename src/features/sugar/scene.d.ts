/** Towers of sugar cubes: a brand's height is its figure divided by `unit`. */
export type ShelfBrand = { id: number; model: string; block?: string; shelf?: string };
export type ShelfOptions = {
  brands: ShelfBrand[]; value: (brand: ShelfBrand) => number; unit: number; selected: number;
  onPick: (id: number) => void; onFrame: (labels: { id: number; at: [number, number] }[]) => void;
};
export type Shelf = { set(value: ShelfOptions['value'], unit: number): void; select(id: number): void; move(step: 1 | -1): void };
export type Viewer = { swap(model: string): void };
/** Brands on a shelf; `open` flies one to its page, where it stands inside the element `slot` returns. */
export type RosterOptions = {
  brands: ShelfBrand[]; selected: number; open?: number; model: string; slot: () => Element | null;
  onSelect: (id: number) => void; onOpen: (id: number) => void; onFrame: ShelfOptions['onFrame'];
};
export type Roster = { select(id: number): void; open(id: number | undefined, model: string): void };
export type Modes = {
  roster: { options: RosterOptions; controls: Roster };
  field: { options: Record<string, never>; controls: unknown };
  shelf: { options: ShelfOptions; controls: Shelf };
  /** `red` is the item on the red stand, the first unless told otherwise. */
  viewer: { options: { ids: string[]; red?: number }; controls: Viewer };
};
export class Stage {
  host: HTMLElement | null;
  mount<K extends keyof Modes>(host: HTMLElement, mode: K, options: Modes[K]['options']): Modes[K]['controls'];
  unmount(): void;
  /** Returns a function that stops waiting; a picture nobody waits for is not drawn. */
  packshot(model: string, done: (url: string) => void): () => void;
}
