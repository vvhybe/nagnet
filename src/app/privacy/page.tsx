import { APP } from "../../app";
import { PrivacyPage } from "../../frame/PrivacyPage";
import { Dressed } from "../../ui/Dressed";
import { metaOf } from "../seo";

export const metadata = metaOf({
  title: "Speed test privacy: who is asked, and why",
  description:
    "The speed test on vvhybe.app collects nothing: no account, no cookies, no ads, no tracking. Everybody it has to ask to test your line, when it asks them, and why.",
  path: "/privacy",
});

export default function Page() {
  return (
    <Dressed>
      <PrivacyPage app={APP} />
    </Dressed>
  );
}
