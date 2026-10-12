import { createFileRoute } from "@tanstack/react-router";
import { useEffect } from "react";
import { installGzaBridge } from "../gza/bridge";
import { markup } from "../gza/markup";

const title = "Gza — 1-on-1 lessons with people one bend ahead";
const desc =
  "Gza: 1-on-1 online lessons with verified teachers and coaches who have already been where you're going.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: desc },
      { property: "og:title", content: title },
      { property: "og:description", content: desc },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  useEffect(() => {
    const w = window as unknown as { __gzaBooted?: boolean };
    if (w.__gzaBooted) return;
    w.__gzaBooted = true;
    installGzaBridge();
    import("../gza/boot").then((m) => m.bootGza());
  }, []);
  return <div dangerouslySetInnerHTML={{ __html: markup }} />;
}
