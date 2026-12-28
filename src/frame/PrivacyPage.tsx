import type { AppInfo } from "./Frame";

/** What the footer's few words stand for, in full. The same page in every app that collects nothing. */
export function PrivacyPage({ app }: { app: AppInfo }) {
  if (!app.privacy)
    throw new Error(`${app.name} may collect something: write down what, in a privacy page of its own.`);
  const { kept, asks = [] } = app.privacy;
  return (
    <article className="w-full max-w-[64ch] self-center text-base leading-relaxed">
      <h1 className="text-3xl leading-tight font-semibold">Privacy</h1>
      <p className="mt-4">I collect nothing about you. No account, no cookies, no ads, no tracking. {kept}</p>

      <h2 className="mt-10 text-xl font-semibold">Who sees your address</h2>
      <p className="mt-3">
        Cloudflare does, because it delivers this site to you. Every host of every site you open sees as much.{" "}
        {asks.length
          ? "The app also has to ask others for something, and each of them sees your address then:"
          : "Nobody else is asked for anything."}
      </p>
      {asks.length > 0 && (
        <ul className="mt-5 divide-y divide-edge border-y border-edge">
          {asks.map(({ who, when, why }) => (
            <li key={who} className="py-3">
              <strong className="font-medium">{who}</strong>
              <p className="text-dim">
                {when}: {why}
              </p>
            </li>
          ))}
        </ul>
      )}

      <h2 className="mt-10 text-xl font-semibold">You can check</h2>
      <p className="mt-3">
        Don't take my word for it:{" "}
        <a href={app.repo} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">
          read the code
        </a>
        .
      </p>
    </article>
  );
}
