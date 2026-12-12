import { TalentUniverse } from "@/components/talent-universe";
import { novaConfigured } from "@/lib/nova-mcp";

export default function Home() {
  // Read on the server: the Universe loading copy only mentions Nova when the live search is set up.
  return <TalentUniverse novaLive={novaConfigured()} />;
}
