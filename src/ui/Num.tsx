import NumberFlow from "@number-flow/react";
import { useEffect, useRef, useState, type ComponentProps } from "react";
import { cx } from "./look";

/** Only the digits that changed roll: up when it grows, down when it shrinks. */
const ROLL = { duration: 450, easing: "cubic-bezier(0.32, 0.72, 0, 1)" };
/** A reading that never rests rolls faster, and only this often: a blur says nothing. */
const LIVE = { duration: 320, easing: "cubic-bezier(0.32, 0.72, 0, 1)" };
const LIVE_EVERY_MS = 360;
const FADE = { duration: 200, easing: "ease-out" };

type Props = Omit<ComponentProps<typeof NumberFlow>, "value" | "format"> & {
  /** Null: not measured, which is never shown as a number. */
  value: number | null | undefined;
  /** What stands there instead. */
  none?: string;
  /** Digits after the point. Speeds under ten have one. */
  decimals?: number | "speed";
  /** It is being measured right now. */
  live?: boolean;
};

export function Num({ value, none = "–", decimals = 0, live = false, className, ...rest }: Props) {
  const paced = usePaced(value ?? null, live ? LIVE_EVERY_MS : 0);
  if (paced === null) return <span className={className}>{none}</span>;
  const after = decimals === "speed" ? (paced < 10 ? 1 : 0) : decimals;
  const roll = live ? LIVE : ROLL;
  return (
    <NumberFlow
      value={paced}
      locales="en"
      format={{ minimumFractionDigits: after, maximumFractionDigits: after, useGrouping: false }}
      transformTiming={roll}
      spinTiming={roll}
      opacityTiming={FADE}
      className={cx("num", className)}
      {...rest}
    />
  );
}

/** The newest value, but not more often than every so many ms. */
function usePaced(value: number | null, every: number) {
  const [shown, setShown] = useState(value);
  const at = useRef(0);
  useEffect(() => {
    const wait = every && value !== null ? Math.max(0, at.current + every - performance.now()) : 0;
    const show = () => {
      at.current = performance.now();
      setShown(value);
    };
    const t = setTimeout(show, wait);
    return () => clearTimeout(t);
  }, [value, every]);
  return every ? shown : value;
}
