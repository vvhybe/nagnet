import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { APP } from "../app";
import { Frame } from "../frame/Frame";

/** A page is fetched when its link is followed, not before: the line is being measured. */
const Inside = (props: ComponentProps<typeof Link>) => <Link {...props} prefetch={false} />;

/** The header and footer every vvhybe app wears, with this one's facts and its way home. */
export const Dressed = ({ children }: { children: ReactNode }) => (
  <Frame app={APP} link={Inside}>
    {children}
  </Frame>
);
