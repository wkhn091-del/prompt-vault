import "server-only";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { Client, StreamableHTTPClientTransport, SSEClientTransport, auth, type OAuthClientProvider } from "@modelcontextprotocol/client";
import { updateConnector, type ConnectorRow, type ConnectorSecret } from "./store";

/* ---------- SSRF guard: user-supplied MCP URLs may only reach public HTTPS hosts ---------- */

function privateV4(ip: string): boolean {
  const [a, b] = ip.split(".").map(Number);
  return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
}

function privateIp(ip: string): boolean {
  if (isIP(ip) === 4) return privateV4(ip);
  const v6 = ip.toLowerCase();
  if (v6.startsWith("::ffff:")) return privateV4(v6.slice(7));
  return v6 === "::1" || v6 === "::" || v6.startsWith("fc") || v6.startsWith("fd") || v6.startsWith("fe80");
}

export async function assertPublicUrl(raw: string | URL): Promise<URL> {
  const u = new URL(raw);
  if (u.protocol !== "https:") throw new Error("only https URLs are allowed");
  if (u.username || u.password) throw new Error("credentials in URL are not allowed");
  const host = u.hostname.replace(/^\[|\]$/g, "");
  if (/^(localhost|.*\.local|.*\.internal|metadata\.google\.internal)$/i.test(host)) throw new Error("private host");
  const addrs = isIP(host) ? [{ address: host }] : await lookup(host, { all: true, verbatim: true });
  if (!addrs.length || addrs.some((a) => privateIp(a.address))) throw new Error("private address");
  return u;
}

/** fetch that re-checks every hop, including redirects. */
export const safeFetch: typeof fetch = async (input, init) => {
  let url = new URL(typeof input === "string" || input instanceof URL ? input : input.url);
  const baseInit: RequestInit = { ...(input instanceof Request ? { method: input.method, headers: input.headers, body: input.body } : {}), ...init };
  for (let hop = 0; hop < 4; hop++) {
    await assertPublicUrl(url);
    const res = await fetch(url, { ...baseInit, redirect: "manual" });
    if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
      url = new URL(res.headers.get("location")!, url);
      continue;
    }
    return res;
  }
  throw new Error("too many redirects");
};

/* ---------- OAuth: the connector row is the credential store ---------- */

export class DbOAuthProvider implements OAuthClientProvider {
  authorizationUrl: URL | null = null;
  constructor(
    private row: ConnectorRow,
    private redirect: string,
    private stateValue: string | null,
  ) {}

  get redirectUrl() {
    return this.redirect;
  }
  get clientMetadata() {
    return {
      client_name: "Omek AI",
      redirect_uris: [this.redirect],
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      token_endpoint_auth_method: "none",
    };
  }
  state() {
    return this.stateValue ?? crypto.randomUUID();
  }
  private async persist(patch: Partial<ConnectorSecret>) {
    this.row.secret = { ...this.row.secret, ...patch };
    await updateConnector(this.row.id, { secret: this.row.secret });
  }
  clientInformation() {
    return this.row.secret.client as never;
  }
  async saveClientInformation(info: unknown) {
    await this.persist({ client: info as Record<string, unknown>, redirect: this.redirect });
  }
  tokens() {
    return this.row.secret.tokens as never;
  }
  async saveTokens(tokens: unknown) {
    await this.persist({ tokens: tokens as Record<string, unknown> });
  }
  redirectToAuthorization(url: URL) {
    this.authorizationUrl = url;
  }
  async saveCodeVerifier(v: string) {
    await this.persist({ verifier: v });
  }
  codeVerifier() {
    return this.row.secret.verifier ?? "";
  }
  async saveDiscoveryState(state: unknown) {
    await this.persist({ discovery: state as Record<string, unknown> });
  }
  discoveryState() {
    return this.row.secret.discovery as never;
  }
  async invalidateCredentials(scope: "all" | "client" | "tokens" | "verifier" | "discovery") {
    const s = { ...this.row.secret };
    if (scope === "all" || scope === "client") delete s.client;
    if (scope === "all" || scope === "tokens") delete s.tokens;
    if (scope === "all" || scope === "verifier") delete s.verifier;
    if (scope === "all" || scope === "discovery") delete s.discovery;
    this.row.secret = s;
    await updateConnector(this.row.id, { secret: s });
  }
}

export function callbackUrl(origin: string): string {
  return `${origin}/api/os/hub/connectors/callback`;
}

function registeredRedirects(row: ConnectorRow): string[] {
  const uris = row.secret.client?.redirect_uris;
  if (Array.isArray(uris)) return uris.filter((u): u is string => typeof u === "string");
  return row.secret.redirect ? [row.secret.redirect] : [];
}

/** A client registered on localhost cannot authorize the live site, and the reverse. */
async function dropStaleClient(row: ConnectorRow, redirect: string): Promise<void> {
  if (!row.secret.client) return;
  const known = registeredRedirects(row);
  if (known.includes(redirect)) return;
  const next = { ...row.secret };
  delete next.client;
  delete next.tokens;
  delete next.verifier;
  delete next.discovery;
  delete next.redirect;
  row.secret = next;
  await updateConnector(row.id, { secret: next, status: "pending" });
}

/** Starts (or silently completes) OAuth. Returns the URL to send the user to, or null when already authorized. */
export async function beginOAuth(row: ConnectorRow, origin: string): Promise<string | null> {
  const redirect = callbackUrl(origin);
  await dropStaleClient(row, redirect);
  const state = crypto.randomUUID();
  await updateConnector(row.id, { oauthState: state, status: "pending" });
  const provider = new DbOAuthProvider(row, callbackUrl(origin), state);
  const result = await auth(provider, { serverUrl: row.url, fetchFn: safeFetch });
  if (result === "AUTHORIZED") return null;
  if (!provider.authorizationUrl) throw new Error("no authorization url");
  return provider.authorizationUrl.toString();
}

export async function finishOAuth(row: ConnectorRow, origin: string, code: string, iss?: string): Promise<void> {
  const provider = new DbOAuthProvider(row, callbackUrl(origin), row.oauthState);
  const result = await auth(provider, { serverUrl: row.url, authorizationCode: code, iss, fetchFn: safeFetch } as Parameters<typeof auth>[1]);
  if (result !== "AUTHORIZED") throw new Error("authorization not completed");
}

/* ---------- sessions ---------- */

export type McpTool = { name: string; description: string; inputSchema: Record<string, unknown> };

async function open(row: ConnectorRow, origin: string): Promise<Client> {
  await assertPublicUrl(row.url);
  const headers: Record<string, string> = {};
  if (row.authType === "header" && row.headerName && row.secret.header) headers[row.headerName] = row.secret.header;
  const authProvider = row.authType === "oauth" ? new DbOAuthProvider(row, callbackUrl(origin), null) : undefined;
  const client = new Client({ name: "omek-ai", version: "1.0.0" });
  try {
    await client.connect(new StreamableHTTPClientTransport(new URL(row.url), { authProvider, requestInit: { headers }, fetch: safeFetch }));
    return client;
  } catch (e) {
    if (/401|unauthor/i.test(String((e as Error)?.message))) throw e;
    const legacy = new Client({ name: "omek-ai", version: "1.0.0" });
    await legacy.connect(new SSEClientTransport(new URL(row.url), { authProvider, requestInit: { headers }, fetch: safeFetch }));
    return legacy;
  }
}

const toolCache = new Map<string, { at: number; tools: McpTool[] }>();

export async function withClient<T>(row: ConnectorRow, origin: string, run: (c: Client) => Promise<T>): Promise<T> {
  const client = await open(row, origin);
  try {
    return await run(client);
  } finally {
    await client.close().catch(() => undefined);
  }
}

export async function listTools(row: ConnectorRow, origin: string, fresh = false): Promise<McpTool[]> {
  const hit = toolCache.get(row.id);
  if (!fresh && hit && Date.now() - hit.at < 5 * 60_000) return hit.tools;
  const tools = await withClient(row, origin, async (c) => {
    const r = await c.listTools();
    return r.tools.slice(0, 120).map((t) => ({
      name: t.name,
      description: (t.description ?? "").slice(0, 1200),
      inputSchema: (t.inputSchema as Record<string, unknown>) ?? { type: "object", properties: {} },
    }));
  });
  toolCache.set(row.id, { at: Date.now(), tools });
  await updateConnector(row.id, { tools: tools.map((t) => ({ name: t.name, description: t.description.slice(0, 400) })), status: "connected" });
  return tools;
}

export type ToolOutput = { text: string; images: { mime: string; base64: string }[]; isError: boolean };

export async function callTool(row: ConnectorRow, origin: string, name: string, args: Record<string, unknown>): Promise<ToolOutput> {
  return withClient(row, origin, async (c) => {
    const r = (await c.callTool({ name, arguments: args })) as {
      content?: { type: string; text?: string; data?: string; mimeType?: string; resource?: { text?: string; uri?: string } }[];
      isError?: boolean;
      structuredContent?: unknown;
    };
    const parts: string[] = [];
    const images: ToolOutput["images"] = [];
    for (const b of r.content ?? []) {
      if (b.type === "text" && b.text) parts.push(b.text);
      else if (b.type === "image" && b.data && b.mimeType) images.push({ mime: b.mimeType, base64: b.data });
      else if (b.type === "resource" && b.resource) parts.push(b.resource.text ?? b.resource.uri ?? "");
      else if (b.type === "resource_link") parts.push(JSON.stringify(b));
    }
    if (!parts.length && r.structuredContent) parts.push(JSON.stringify(r.structuredContent));
    return { text: parts.join("\n").slice(0, 16_000), images, isError: Boolean(r.isError) };
  });
}
