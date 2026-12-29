import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { APP } from "../app";
import { Frame } from "../frame/Frame";
import { OUT_ICON } from "../mark";

/** A page is fetched when its link is followed, not before: the line is being measured. */
const Inside = (props: ComponentProps<typeof Link>) => <Link {...props} prefetch={false} />;

const OUT = { ...APP, icon: OUT_ICON };

/** The header and footer every vvhybe app wears, with this one's facts and its way home. */
export const Dressed = ({ out, children }: { out?: boolean; children: ReactNode }) => (
  <Frame app={out ? OUT : APP} link={Inside}>
    {children}
  </Frame>
);
