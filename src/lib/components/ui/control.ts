/**
 * The three control strings every admin form shares.
 *
 * These are Tailwind utilities, not a stylesheet: a form control is a utility
 * composition, and the only thing that made the old admin unmaintainable was
 * that the same composition was retyped ~120 times (`border border-slate-200
 * p-2`) and had already drifted between pages. `Input`/`Select`/`Textarea`/
 * `Checkbox` read from here, so the border, the height and the padding of a
 * control are decided once. A page that needs a genuinely different control
 * writes its own; it does not fork these.
 *
 * Colours come from the token aliases (`border-line`, `bg-paper`, `text-muted`),
 * never from a Tailwind palette or a hex literal — `layout.css` is the only file
 * allowed to know a value.
 */
export const CONTROL =
	'w-full border border-line/25 bg-paper px-2 py-1.5 text-sm text-ink placeholder:text-muted/70 ' +
	'disabled:cursor-not-allowed disabled:bg-wash/50 disabled:text-muted';

/** Table body rows: a hairline rule and a wash hover, no zebra striping. */
export const ROW = 'border-b border-line/10 transition-colors hover:bg-wash/40';

/** Table cells. `px-3` matches the header so columns line up without a grid. */
export const CELL = 'px-3 py-2.5 text-sm align-middle';
