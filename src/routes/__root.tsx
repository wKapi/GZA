import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import gzaCss from "../gza/gza.css?url";
import gzaAppCss from "../gza/app.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";

function NotFoundComponent() {
  return (
    <div className="site app">
      <main className="wrap" style={{ minHeight: "80vh", display: "grid", placeItems: "center", textAlign: "center" }}>
        <div>
          <svg viewBox="0 0 200 80" width="220" aria-hidden="true">
            <path d="M5 60 C 50 60, 60 30, 100 30 S 150 60, 175 40" fill="none" stroke="var(--brand)" strokeWidth="3" strokeLinecap="round" strokeDasharray="6 8" />
          </svg>
          <h1>გზა აქ წყდება · <em>This road ends here</em></h1>
          <p style={{ margin: "12px 0 24px" }}>ეს გვერდი ვერ ვიპოვეთ. · We couldn’t find this page.</p>
          <a className="btn btn--brand" href="/">მთავარი · Home</a>{" "}
          <Link className="btn btn--ghost" to="/tutors">მასწავლებლები · Find a tutor</Link>
        </div>
      </main>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          გვერდი ვერ ჩაიტვირთა · This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          რაღაც შეფერხდა ჩვენს მხარეს — სცადე ხელახლა ან დაბრუნდი მთავარზე. · Something went wrong on our end. Try again or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            ხელახლა · Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            მთავარი · Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      
      
      { name: "author", content: "Gza" },
      
      
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/favicon.ico", type: "image/x-icon" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Noto+Sans+Display:ital,wdth,wght@0,62.5..100,300..900;1,62.5..100,300..900&family=Noto+Sans+Georgian:wdth,wght@62.5..100,300..900&family=Noto+Serif+Display:ital,wght@1,400..700&family=Noto+Serif+Georgian:wght@400..700&family=Noto+Sans:ital,wdth,wght@0,87.5..100,400..700;1,87.5..100,400..700&display=swap" },
      { rel: "stylesheet", href: gzaCss },
      { rel: "stylesheet", href: gzaAppCss },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="ka">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <Outlet />
    </QueryClientProvider>
  );
}
