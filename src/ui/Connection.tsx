import type { ReactNode } from "react";
import { shortName } from "../clues/names";
import type { Case } from "../detective/case";
import { places } from "../world/places";
import { Empty, ms, Out } from "./bits";

function Fact({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[124px_minmax(0,1fr)] gap-4 border-t border-edge py-2.5">
      <dt className="text-dim">{name}</dt>
      <dd className="break-words">{children}</dd>
    </div>
  );
}

export function Connection({ c, hidden }: { c: Case; hidden: boolean }) {
  const { who, udp, device, handshake: h } = c;
  if (!who && !device) return <Empty>Asking the internet who you are.</Empty>;
  const secret = (text: string) =>
    hidden ? <span className="text-dim">Hidden</span> : <span className="readout break-all">{text}</span>;
  const colo = who && places.colo(who.colo);
  const link = device?.link;
  return (
    <dl>
      {who && (
        <>
          <Fact name="Address">{secret(who.ip)}</Fact>
          {who.v6 !== who.ip && <Fact name="IPv6">{who.v6 ? secret(who.v6) : "None"}</Fact>}
          {who.hostname && <Fact name="Reverse name">{secret(who.hostname)}</Fact>}
          <Fact name="Provider">
            <span title={who.provider ?? undefined}>{who.provider ? shortName(who.provider) : "Not on record"}</span>
            {who.asn && (
              <>
                {", "}
                <Out href={`https://radar.cloudflare.com/as${who.asn}`}>AS{who.asn}</Out>
              </>
            )}
          </Fact>
          <Fact name="Answered from">{colo ? `${colo.city} (${who.colo})` : who.colo || "Not known"}</Fact>
          <Fact name="Encryption">
            {who.tls.replace("TLSv", "TLS ") || "Not known"}
            {who.kex && <span className="text-dim">, key by {who.kex}</span>}
          </Fact>
        </>
      )}
      {udp && (
        <Fact name="UDP">
          {udp.open ? "Open" : "Blocked"}
          {udp.nat && (
            <span className="text-dim">, {udp.nat === "easy" ? "others can reach you" : "strict router"}</span>
          )}
        </Fact>
      )}
      {c.apple && (
        <Fact name="Private Relay">
          {c.apple.allowed ? "Let through" : "Refused by this network"}
          <span className="text-dim">, for Apple devices with iCloud+</span>
        </Fact>
      )}
      {h && (
        <Fact name="First contact">
          {[
            h.dns !== null && `name ${ms(h.dns)}`,
            `connect ${ms(h.tcp)}`,
            h.tls > 0 && `encrypt ${ms(h.tls)}`,
            `answer ${ms(h.first)}`,
          ]
            .filter(Boolean)
            .join(", ")}{" "}
          ms
        </Fact>
      )}
      {device && (
        <Fact name="Device">
          {device.browser} on {device.os}
          {device.cores && <span className="text-dim">, {device.cores} cores</span>}
        </Fact>
      )}
      {link?.effectiveType && (
        <Fact name="Browser's guess">
          {link.type ? `${link.type}, ` : ""}
          {link.effectiveType.toUpperCase()} class, {link.downlink} Mbps
          {link.saveData && ", saving data"}
        </Fact>
      )}
    </dl>
  );
}
