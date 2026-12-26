import { APP } from "./app";
import { Frame } from "./frame/Frame";

export function App() {
  return (
    <Frame app={APP}>
      <div className="flex flex-col items-center gap-4 text-center">
        <h2 className="text-2xl font-semibold">Is your wifi guilty?</h2>
        <button type="button" className="rounded-md border border-edge px-4 py-2 text-base hover:border-fg">
          Watch my wifi
        </button>
        <p className="text-dim">Takes a minute. Uses up to 100 MB.</p>
      </div>
    </Frame>
  );
}
