import {
  AmazonLogo,
  Cloud,
  GameController,
  MicrosoftTeamsLogo,
  OpenAiLogo,
  SlackLogo,
  WindowsLogo,
  type Icon,
} from "@phosphor-icons/react";
import {
  siAkamai,
  siApple,
  siBunnydotnet,
  siClaude,
  siCloudflare,
  siDigitalocean,
  siDiscord,
  siDocker,
  siEpicgames,
  siFacebook,
  siFastly,
  siGithub,
  siGmail,
  siGoogle,
  siGooglecloud,
  siInstagram,
  siLetsencrypt,
  siNetflix,
  siNpm,
  siOvh,
  siPlaystation,
  siReddit,
  siSpotify,
  siSteam,
  siTelegram,
  siTiktok,
  siTwitch,
  siVercel,
  siWhatsapp,
  siWikipedia,
  siX,
  siYoutube,
  siZoom,
} from "simple-icons";

/** Companies' own marks, in the colour of the text around them. */
const DRAWN: Record<string, { path: string }> = {
  Akamai: siAkamai,
  Apple: siApple,
  "bunny.net": siBunnydotnet,
  Claude: siClaude,
  Cloudflare: siCloudflare,
  DigitalOcean: siDigitalocean,
  Discord: siDiscord,
  "Docker Hub": siDocker,
  "Epic Games": siEpicgames,
  Facebook: siFacebook,
  Fastly: siFastly,
  GitHub: siGithub,
  Gmail: siGmail,
  "Google Cloud": siGooglecloud,
  "Google Search": siGoogle,
  Instagram: siInstagram,
  "Let's Encrypt": siLetsencrypt,
  Netflix: siNetflix,
  npm: siNpm,
  OVHcloud: siOvh,
  PlayStation: siPlaystation,
  Reddit: siReddit,
  Spotify: siSpotify,
  Steam: siSteam,
  Telegram: siTelegram,
  TikTok: siTiktok,
  Twitch: siTwitch,
  Vercel: siVercel,
  WhatsApp: siWhatsapp,
  Wikipedia: siWikipedia,
  X: siX,
  YouTube: siYoutube,
  Zoom: siZoom,
};
/** Those whose makers don't lend their mark to the first collection. Xbox lends it to nobody. */
const OTHERS: Record<string, Icon> = {
  AWS: AmazonLogo,
  Azure: WindowsLogo,
  ChatGPT: OpenAiLogo,
  "Microsoft 365": WindowsLogo,
  // it lends its mark to nobody either
  "Oracle Cloud": Cloud,
  Slack: SlackLogo,
  Teams: MicrosoftTeamsLogo,
  Xbox: GameController,
};

export function Brand({ name, size = 18, className }: { name: string; size?: number; className?: string }) {
  const Other = OTHERS[name];
  if (Other) return <Other size={size + 2} weight="fill" className={className} aria-hidden />;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <path d={DRAWN[name]?.path} />
    </svg>
  );
}
