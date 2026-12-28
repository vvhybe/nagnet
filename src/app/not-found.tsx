import type { Metadata } from "next";
import Link from "next/link";
import { Dressed } from "../ui/Dressed";

export const metadata: Metadata = { title: "Nothing here | vvhybe", robots: { index: false }, alternates: {} };

export default function NotFound() {
  return (
    <Dressed>
      <div className="text-center text-base">
        <h1 className="font-display text-3xl font-medium text-balance">There is nothing here</h1>
        <p className="mt-3 text-balance text-dim">
          The address is wrong, or the page is gone. Your line is fine, for once.{" "}
          <Link href="/" className="text-fg underline underline-offset-4">
            Back to the start
          </Link>
        </p>
      </div>
    </Dressed>
  );
}
