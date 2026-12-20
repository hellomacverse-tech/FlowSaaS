import "server-only";
import { Agent } from "undici";
import { lookup } from "node:dns";
import { assertPublicUrl, isBlockedIp, SsrfError } from "./ssrf";

/**
 * Fetch for user-supplied URLs. Two layers, because a pre-flight check alone
 * loses to DNS rebinding (name resolves public for the check, private for the
 * real request): (1) `assertPublicUrl` up front for clear errors, and (2) a
 * custom `lookup` on the connection itself that re-validates the address the
 * socket is ACTUALLY about to use ("re-resolve on connect"). Redirects are
 * never followed (a public host could 302 to an internal one); 5s timeout.
 */
