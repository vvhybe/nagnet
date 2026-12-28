import { FRONT } from "../answers/answers";
import { Intro, Questions, Reply } from "../ui/Answers";
import { App } from "../ui/App";
import { Facts, THE_APP, THE_SITE } from "./seo";

export default function Page() {
  return (
    <>
      <Facts of={{ "@graph": [THE_SITE, THE_APP] }} />
      <App
        ask={<Intro a={FRONT} />}
        more={
          <>
            <Reply a={FRONT} />
            <Questions />
          </>
        }
      />
    </>
  );
}
