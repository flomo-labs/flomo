"use client";

import { computeRoute } from "@vercel/analytics";
import { Analytics, type BeforeSendEvent } from "@vercel/analytics/react";
import { useParams, usePathname } from "next/navigation";
import { Suspense } from "react";
import { redactPath, redactUrl } from "@/lib/analytics-url";

function redactEvent(event: BeforeSendEvent): BeforeSendEvent {
  return { ...event, url: redactUrl(event.url) };
}

function RedactedAnalytics() {
  const pathname = usePathname();
  const params = useParams<Record<string, string | string[]>>();
  // `beforeSend` só alcança o endereço: a rota e o caminho vão à parte e são
  // limpos aqui. O componente de `/next` não deixa passar a rota, por isso o de
  // `/react` com as mesmas variáveis que ele lê. A `key` conta a visita quando
  // dois endereços limpos ficam iguais (de um perfil para outro).
  return (
    <Analytics
      key={pathname}
      framework="next"
      basePath={process.env.NEXT_PUBLIC_VERCEL_OBSERVABILITY_BASEPATH}
      configString={process.env.NEXT_PUBLIC_VERCEL_OBSERVABILITY_CLIENT_CONFIG}
      route={redactPath(computeRoute(pathname, params) ?? pathname)}
      path={redactPath(pathname)}
      beforeSend={redactEvent}
    />
  );
}

export function SiteAnalytics() {
  return (
    <Suspense fallback={null}>
      <RedactedAnalytics />
    </Suspense>
  );
}
