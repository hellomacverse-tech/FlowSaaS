import "server-only";
import type { Agent } from "undici";
import { lookup } from "node:dns";
import { assertPublicUrl, isBlockedIp, SsrfError } from "./ssrf";

let agentPromise: Promise<Agent> | null = null;

async function getAgent(): Promise<Agent> {
  if (!agentPromise) {
    agentPromise = import("undici").then(
      ({ Agent }) =>
        new Agent({
          connect: {
            lookup: (hostname, options, callback) => {
              lookup(hostname, options, (err, address, family) => {
                if (err) return callback(err, address, family);
                const addresses = Array.isArray(address)
                  ? address.map((a) => a.address)
                  : [address as string];
                const blocked = addresses.find(isBlockedIp);
                if (blocked) {
                  return callback(
                    new SsrfError("That address is not allowed.") as unknown as Error,
                    "",
                    4
                  );
                }
                return callback(null, address, family);
              });
            },
          },
        })
    );
  }
  return agentPromise;
}

export async function safeFetch(
  rawUrl: string,
  init: RequestInit = {},
  timeoutMs = 5000
): Promise<Response> {
  const url = await assertPublicUrl(rawUrl);
  const dispatcher = await getAgent();
  return fetch(url, {
    ...init,
    redirect: "manual",
    signal: AbortSignal.timeout(timeoutMs),
    // @ts-expect-error -- `dispatcher` is an undici extension to fetch, absent from the DOM RequestInit type
    dispatcher,
  });
}
