import { Buildings, GlobeSimple, MaskSad, type Icon } from "@phosphor-icons/react";
import { useRef, type ReactNode } from "react";
import { TRUST } from "../detective/tongue";
import type { Session } from "../session";
import type { Level } from "../status/read";
import { cx, Light, Out } from "./bits";
import { useWidth } from "./useSession";

/** Whether the line believes whoever says "this way": about routes on the left, about names on the right. */
export function Road({ s }: { s: Session }) {
  const { routes } = s.case;
  const refuses = routes?.refuses ?? null;
  return (
    <div className="grid gap-x-12 gap-y-9 lg:grid-cols-2">
      <section className="min-w-0">
        <h3 className="mb-4 text-lg font-medium">Hijacked routes</h3>
        <Fork refuses={refuses} />
        <p className="mt-5 max-w-[60ch]">
          {!routes
            ? "Two addresses are asked, one signed properly and one under a false signature. A careful provider won't go to the second."
            : refuses
              ? "The false route was refused, by your provider or by whoever carries it. That is how it should be."
              : refuses === false
                ? "The false route was followed. Whoever announces somebody else's address can have your traffic come to them."
                : "It couldn't be told: the honest address didn't answer either, or something in your browser stopped the question."}
        </p>
        {!s.kind && refuses !== null && <p className="mt-2">{refuses ? TRUST.careful : TRUST.fooled}</p>}
        <p className="mt-2 text-sm text-dim">
          The test is Cloudflare&apos;s. <Out href="https://isbgpsafeyet.com">See who else fails it</Out>
        </p>
      </section>
      <dl className="min-w-0 lg:-mt-1">
        <Signed s={s} />
        <Forged s={s} />
        <LookedUp s={s} />
        <Hidden s={s} />
      </dl>
    </div>
  );
}

function Row({
  name,
  says,
  level,
  children,
}: {
  name: string;
  says: string;
  /** Null: as it should be. Left out: nothing to judge. */
  level?: Level | null;
  children: ReactNode;
}) {
  return (
    <div className="border-t border-edge py-3.5 first:border-t-0 lg:first:pt-1">
      <dt className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
        <span className="font-medium">{name}</span>
        <span className="ml-auto flex items-center gap-2">
          {level !== undefined && <Light level={level} size={16} />}
          <span className={level === undefined ? "text-dim" : undefined}>{says}</span>
        </span>
      </dt>
      <dd className="mt-1 max-w-[60ch] text-sm text-dim">{children}</dd>
    </div>
  );
}

const WAITS = "checked when you investigate";

function Signed({ s }: { s: Session }) {
  const { routes } = s.case;
  const told = {
    yes: { says: "signed", level: null, why: "Others can tell your provider from somebody who only claims to be it." },
    no: {
      says: "not signed",
      level: "warning",
      why: "If somebody else claims your provider's addresses, nobody can tell who is lying.",
    },
    wrong: {
      says: "signed for somebody else",
      level: "alert",
      why: "Careful networks may drop your traffic: the signature names another network than the one you are on.",
    },
  } as const;
  const is = routes?.signed ? told[routes.signed] : null;
  return (
    <Row
      name="Your provider's own addresses"
      says={is?.says ?? (routes ? "not known" : "not checked yet")}
      level={is?.level}
    >
      {is?.why ?? "Whether the owner of your address signed which network may speak for it."}
    </Row>
  );
}

function Forged({ s }: { s: Session }) {
  const { lookups } = s.case;
  const checks = lookups?.checks;
  return (
    <Row
      name="Forged names"
      says={checks ? "refused" : checks === false ? "believed" : lookups ? "not known" : WAITS}
      level={checks ? null : checks === false ? "warning" : undefined}
    >
      {checks
        ? "Your name server checks the signature of a name (DNSSEC) before it sends you anywhere."
        : checks === false
          ? "Your name server doesn't look at signatures (DNSSEC). 1.1.1.1, 8.8.8.8 and 9.9.9.9 do."
          : "Whether your name server falls for a name with a wrong signature (DNSSEC)."}
    </Row>
  );
}

function LookedUp({ s }: { s: Session }) {
  const { lookups, who } = s.case;
  const by = lookups?.by ?? [];
  const own = by.some((b) => b.asn === who?.asn);
  return (
    <Row
      name="Who looks up your names"
      says={by.length ? by.map((b) => b.name).join(", ") : lookups ? "not known" : WAITS}
      level={by.length ? "info" : undefined}
    >
      {!by.length
        ? "Whoever runs your name server sees the name of every site you open. This is the DNS leak test."
        : own
          ? "Your provider does, so it sees the name of every site you open."
          : "Not your provider. They see the name of every site you open. On a VPN, it should be the VPN's own."}
    </Row>
  );
}

function Hidden({ s }: { s: Session }) {
  const hidden = s.case.routes?.hidden;
  return (
    <Row
      name="Names of the sites you open"
      says={
        hidden ? "hidden" : hidden === false ? "readable on the way" : s.case.routes ? "not known" : "not checked yet"
      }
      level={hidden ? null : hidden === false ? "info" : undefined}
    >
      {hidden
        ? "This browser hides the name of a site from whoever carries your line, where the site offers it (ECH)."
        : hidden === false
          ? "A test site offered to hide its name (ECH), and this browser sent it in the open. In Chrome, Edge and Firefox, turning on secure DNS is usually what it takes. What you do on a site stays encrypted either way."
          : "Whether this browser hides the name of a site from whoever carries your line, where the site offers it (ECH)."}
    </Row>
  );
}

// ---- the fork in the road

const TALL = 148;
const R = 23;
const THICK = 18;
const LABEL = 118;
const TRUNK = 9;

/**
 * Two routes leave the provider: to the owner of an address, and to somebody who only claims one. Lit is where an
 * answer came from. A refused route ends at the provider's door.
 */
function Fork({ refuses }: { refuses: boolean | null }) {
  const box = useRef<HTMLDivElement>(null);
  const width = useWidth(box);
  const end = Math.max(126, width - LABEL - R);
  const from = { x: R + 2, y: TALL / 2 };
  const way = (y: number) => {
    const turn = from.x + R + TRUNK;
    return `M${from.x} ${from.y}L${turn} ${from.y}L${turn + Math.abs(y - from.y)} ${y}L${end} ${y}`;
  };
  const [top, low] = [R + 3, TALL - R - 3];
  const known = refuses !== null;
  const stub = { x: from.x + R + TRUNK + (low - from.y) * 0.72, y: from.y + (low - from.y) * 0.72 };
  return (
    <div ref={box} className="relative" style={{ height: TALL }}>
      {width > 0 && (
        <>
          <svg width={width} height={TALL} fill="none" strokeLinejoin="round" className="absolute inset-0" aria-hidden>
            {refuses === false ? (
              <Conduit d={way(low)} ink="text-alarm" />
            ) : (
              <>
                <path
                  d={way(low)}
                  stroke={known ? "var(--color-edge)" : "var(--color-dim)"}
                  strokeWidth={1.5}
                  strokeDasharray={known ? "1.5 7" : "7 6"}
                  strokeLinecap="round"
                />
                {known && (
                  <Conduit
                    d={`M${from.x} ${from.y}L${from.x + R + TRUNK} ${from.y}L${stub.x} ${stub.y}`}
                    ink="text-signal"
                    round
                  />
                )}
              </>
            )}
            {known ? (
              <Conduit d={way(top)} ink="text-signal" />
            ) : (
              <path
                d={way(top)}
                stroke="var(--color-dim)"
                strokeWidth={1.5}
                strokeDasharray="7 6"
                strokeLinecap="round"
              />
            )}
            {refuses && <circle cx={stub.x} cy={stub.y} r={3.5} className="fill-ok text-ok lit" />}
          </svg>
          <Stop icon={Buildings} x={from.x} y={from.y} ink="border-signal text-fg" />
          <Stop
            icon={GlobeSimple}
            x={end}
            y={top}
            ink={known ? "border-signal text-fg" : "border-dashed border-dim text-dim"}
          />
          <Stop
            icon={MaskSad}
            x={end}
            y={low}
            ink={
              refuses === false
                ? "border-alarm text-alarm"
                : known
                  ? "border-edge text-dim"
                  : "border-dashed border-dim text-dim"
            }
          />
          <Label x={end} y={top} name="the owner" says={known ? "answered" : "not asked yet"} />
          <Label
            x={end}
            y={low}
            name="an impostor"
            says={refuses ? "refused" : refuses === false ? "answered" : "not asked yet"}
            ink={refuses === false ? "text-alarm" : undefined}
          />
          <span className="absolute readout text-dim" style={{ left: 0, top: from.y + R + 10 }}>
            provider
          </span>
        </>
      )}
    </div>
  );
}

const Conduit = ({ d, ink, round }: { d: string; ink: string; round?: boolean }) => (
  <g className={ink} strokeLinecap={round ? "round" : "butt"}>
    <path d={d} stroke="currentColor" strokeWidth={THICK} className="lit" opacity={0.75} />
    <path d={d} stroke="var(--color-panel)" strokeWidth={THICK - 2.5} />
    <path d={d} stroke="currentColor" strokeWidth={THICK - 2.5} opacity={0.1} />
  </g>
);

const Stop = ({ icon: Drawn, x, y, ink }: { icon: Icon; x: number; y: number; ink: string }) => (
  <span
    aria-hidden
    className={cx(
      "absolute grid place-items-center rounded-full border-[1.5px] bg-panel transition-colors duration-300",
      ink,
    )}
    style={{ left: x - R, top: y - R, width: 2 * R, height: 2 * R }}
  >
    <Drawn size={R - 2} />
  </span>
);

const Label = ({
  x,
  y,
  name,
  says,
  ink = "text-dim",
}: {
  x: number;
  y: number;
  name: string;
  says: string;
  ink?: string;
}) => (
  <span className="absolute -translate-y-1/2 whitespace-nowrap" style={{ left: x + R + 10, top: y }}>
    <span className="block leading-tight font-medium">{name}</span>
    <span className={cx("mt-1 block readout", ink)}>{says}</span>
  </span>
);
