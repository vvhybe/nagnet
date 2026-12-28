import { Popover } from "@base-ui/react/popover";
import type { ComponentProps, ReactElement, ReactNode } from "react";
import { cx } from "./bits";

/*
 * The pills of the vvhybe apps: outlined and tinted in the app's own light, filled and glowing when pointed at. Base UI
 * gives the behaviour of what opens and closes, and no look at all.
 */

const PILL =
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-full whitespace-nowrap transition-[background-color,border-color,box-shadow,color,scale] duration-150 active:scale-[0.97] disabled:cursor-default disabled:active:scale-100";
const KINDS = {
  main: "min-h-11 border-2 border-signal bg-signal/22 px-6 text-base font-semibold enabled:hover:bg-signal enabled:hover:text-white enabled:hover:shadow-[0_0_calc(var(--glow)*18px)_var(--color-signal)]",
  line: "min-h-11 border border-edge px-5 text-base enabled:hover:border-signal disabled:opacity-50",
  small:
    "min-h-9 border border-edge px-4 text-sm enabled:hover:border-signal disabled:opacity-50 pointer-coarse:min-h-11",
};
export function Pill({ kind = "small", className, ...rest }: ComponentProps<"button"> & { kind?: keyof typeof KINDS }) {
  return <button type="button" className={cx(PILL, KINDS[kind], className)} {...rest} />;
}

/** One of two or three, side by side in one pill. */
export function Pick<T>({
  about,
  all,
  chosen,
  onPick,
  disabled,
}: {
  about: string;
  all: [T, string][];
  chosen: T;
  onPick: (value: T) => void;
  disabled?: boolean;
}) {
  return (
    <span role="group" aria-label={about} className="inline-flex rounded-full border border-edge p-0.5 text-sm">
      {all.map(([value, name]) => (
        <button
          key={name}
          type="button"
          aria-pressed={value === chosen}
          disabled={disabled}
          onClick={() => onPick(value)}
          className="min-h-8 rounded-full px-3.5 text-dim enabled:hover:text-fg disabled:opacity-60 aria-pressed:bg-fg aria-pressed:text-bg pointer-coarse:min-h-10"
        >
          {name}
        </button>
      ))}
    </span>
  );
}

export function Field({ className, ...rest }: ComponentProps<"input">) {
  return (
    <input
      autoComplete="off"
      autoCapitalize="none"
      spellCheck={false}
      className={cx(
        "min-h-9 min-w-0 rounded-full border border-edge bg-bg px-4 outline-none placeholder:text-dim focus:border-signal max-md:text-[16px] pointer-coarse:min-h-11",
        className,
      )}
      {...rest}
    />
  );
}

/** The small light that says: this is happening now. */
export const Live = ({ still, className }: { still?: boolean; className?: string }) => (
  <i
    className={cx(
      "inline-block size-1.5 shrink-0 rounded-full bg-current lit",
      !still && "live",
      className ?? "text-signal",
    )}
    aria-hidden
  />
);

const BUBBLE =
  "max-w-72 origin-(--transform-origin) rounded-xl border border-edge bg-panel px-4 py-3 font-sans text-sm leading-relaxed text-fg transition-[opacity,scale] duration-200 ease-snap data-ending-style:opacity-0 data-instant:duration-0 data-starting-style:scale-97 data-starting-style:opacity-0";

/** A word of explanation behind a small question mark: opens under a mouse, a finger and a keyboard alike. */
export function Hint({ about, children }: { about: string; children: ReactNode }) {
  return (
    <Popover.Root>
      <Popover.Trigger
        openOnHover
        delay={300}
        aria-label={`About ${about}`}
        className="relative grid size-4 place-items-center rounded-full border border-edge font-sans text-[0.625rem] leading-none text-dim before:absolute before:-inset-3 hover:border-signal hover:text-fg"
      >
        ?
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner sideOffset={8} className="z-50">
          <Popover.Popup className={BUBBLE}>{children}</Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

/** What lies behind a row: opens on a press, and closes on Escape or a press beside it. */
export function Drop({ title, trigger, children }: { title: string; trigger: ReactElement; children: ReactNode }) {
  return (
    <Popover.Root>
      <Popover.Trigger render={trigger} />
      <Popover.Portal>
        <Popover.Positioner sideOffset={4} align="start" collisionPadding={12} className="z-50">
          <Popover.Popup
            className={cx(
              BUBBLE,
              "max-h-(--available-height) w-92 max-w-[calc(100vw-1.5rem)]! overflow-y-auto overscroll-contain shadow-[0_16px_40px_rgb(0_0_0/0.35)]",
            )}
          >
            <Popover.Title className="mb-2 text-base font-medium">{title}</Popover.Title>
            {children}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
