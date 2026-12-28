import { APP, SEARCH } from "../app";
import { Facts } from "./seo";

export default function Page() {
  return (
    <>
      <Facts description={SEARCH.description} />
      <div className="w-full max-w-[64ch] text-base">
        <h1 className="text-3xl leading-tight font-semibold text-balance">{SEARCH.title}</h1>
        <p className="mt-3 text-dim">{APP.line}</p>
      </div>
    </>
  );
}
