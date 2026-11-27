/**
 * Exploratory API probes for Part 2. Read-only and low volume (~15 requests total).
 * Prints a summary and writes everything to reports/probe-results.json.
 *
 *   bun run probe
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { GraphQLClient, type GraphQLError } from "../src/api/graphqlClient";
import { env, hasApiToken } from "../src/config/env";

interface ProbeResult {
  id: string;
  probe: string;
  status?: number;
  observation: string;
  headers?: Record<string, string | null>;
  raw?: unknown;
}

if (!hasApiToken) {
  console.error("PH_API_TOKEN is not set. Copy .env.example to .env and add your token.");
  process.exit(1);
}

const results: ProbeResult[] = [];
const authed = new GraphQLClient({ maxRetries: 0 });
const anon = new GraphQLClient({ token: null, maxRetries: 0 });

const errorText = (errors?: GraphQLError[]) =>
  errors?.map((e) => e.message ?? e.error_description ?? e.error ?? JSON.stringify(e)).join(" | ") ?? "none";

async function probe(id: string, name: string, run: () => Promise<Omit<ProbeResult, "id" | "probe">>) {
  try {
    const result = await run();
    results.push({ id, probe: name, ...result });
    console.log(`[${id}] ${name}\n      ${result.observation}\n`);
  } catch (err) {
    results.push({ id, probe: name, observation: `probe failed: ${String(err)}` });
    console.log(`[${id}] ${name}\n      probe failed: ${String(err)}\n`);
  }
}

await probe("A1", "Query without a token", async () => {
  const r = await anon.query(`{ posts(first: 1) { edges { node { id name } } } }`);
  return {
    status: r.status,
    observation: r.data ? "DATA RETURNED without a token" : `rejected, errors: ${errorText(r.errors)}`,
    raw: r.raw,
  };
});

await probe("A2", "Introspection enabled?", async () => {
  const r = await authed.query<{ __schema: { types: { name: string }[] } }>(`{ __schema { types { name } } }`);
  return {
    status: r.status,
    observation: r.data ? `enabled, ${r.data.__schema.types.length} types exposed` : `disabled: ${errorText(r.errors)}`,
  };
});

await probe("A3", "Field suggestions in errors", async () => {
  const r = await authed.query(`{ posts(first: 1) { edges { node { nam } } } }`);
  const text = errorText(r.errors);
  return { status: r.status, observation: /did you mean/i.test(text) ? `suggestions ON: ${text}` : `no suggestions: ${text}` };
});

await probe("A4", "Malformed query error verbosity", async () => {
  const r = await authed.query(`{ posts(first: 1) { edges { node { id }`);
  return { status: r.status, observation: errorText(r.errors), raw: r.raw };
});

for (const [id, first] of [["A5", 100], ["A6", 0], ["A7", -1]] as const) {
  await probe(id, `Page size first: ${first}`, async () => {
    const r = await authed.query<{ posts: { edges: unknown[] } }>(`query($n: Int!) { posts(first: $n) { edges { node { id } } } }`, { n: first });
    return {
      status: r.status,
      observation: r.data ? `returned ${r.data.posts.edges.length} items` : `error: ${errorText(r.errors)}`,
    };
  });
}

await probe("A8", "Nested query complexity limit", async () => {
  const r = await authed.query(`{
    posts(first: 20) { edges { node { id
      comments(first: 20) { edges { node { id
        replies(first: 20) { edges { node { id body } } }
      } } }
    } } }
  }`);
  return {
    status: r.status,
    observation: r.data ? "deep query ACCEPTED (check response size/time)" : `rejected: ${errorText(r.errors)}`,
  };
});

await probe("A9", "User/maker data exposure", async () => {
  const r = await authed.query(`{ posts(first: 3) { edges { node { name
    user { id username name twitterUsername }
    makers { id username name twitterUsername }
  } } } }`);
  return {
    status: r.status,
    observation: r.data ? "see raw: are names/usernames real or redacted?" : `error: ${errorText(r.errors)}`,
    raw: r.data ?? r.raw,
  };
});

await probe("A10", "Post by non-existent slug", async () => {
  const r = await authed.query(`{ post(slug: "qa-does-not-exist-${Date.now()}") { id } }`);
  return { status: r.status, observation: `data: ${JSON.stringify(r.data)}, errors: ${errorText(r.errors)}` };
});

await probe("A11", "Rate-limit headers", async () => {
  const r = await authed.query(`{ posts(first: 1) { edges { node { id } } } }`);
  const headers = Object.fromEntries(
    ["x-rate-limit-limit", "x-rate-limit-remaining", "x-rate-limit-reset"].map((h) => [h, r.headers.get(h)]),
  );
  return { status: r.status, observation: JSON.stringify(headers), headers };
});

await probe("A12", "Query batching (array body)", async () => {
  const body = [{ query: "{ posts(first: 1) { edges { node { id } } } }" }, { query: "{ posts(first: 1) { edges { node { id } } } }" }];
  const res = await fetch(env.apiUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${env.apiToken}` },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  return { status: res.status, observation: `response starts with: ${text.slice(0, 150)}` };
});

await probe("A13", "Alias overloading (10 aliases)", async () => {
  const aliases = Array.from({ length: 10 }, (_, i) => `a${i}: posts(first: 1) { edges { node { id } } }`).join("\n");
  const r = await authed.query(`{ ${aliases} }`);
  return { status: r.status, observation: r.data ? "accepted (is it counted toward complexity?)" : `rejected: ${errorText(r.errors)}` };
});

await probe("A14", "CORS from an arbitrary origin", async () => {
  const res = await fetch(env.apiUrl, {
    method: "OPTIONS",
    headers: { Origin: "https://example.com", "Access-Control-Request-Method": "POST", "Access-Control-Request-Headers": "authorization,content-type" },
  });
  const headers = {
    "access-control-allow-origin": res.headers.get("access-control-allow-origin"),
    "access-control-allow-credentials": res.headers.get("access-control-allow-credentials"),
  };
  return { status: res.status, observation: JSON.stringify(headers), headers };
});

for (const [id, url] of [["A15", env.apiUrl], ["A16", env.webBaseUrl]] as const) {
  await probe(id, `Security headers on ${url}`, async () => {
    const res = await fetch(url, { method: "GET", redirect: "manual" });
    const names = ["strict-transport-security", "content-security-policy", "x-frame-options", "x-content-type-options", "referrer-policy", "server", "x-powered-by"];
    const headers = Object.fromEntries(names.map((h) => [h, res.headers.get(h)]));
    const missing = names.slice(0, 5).filter((h) => !headers[h]);
    return { status: res.status, observation: missing.length ? `missing: ${missing.join(", ")}` : "all present", headers };
  });
}

mkdirSync("reports", { recursive: true });
writeFileSync("reports/probe-results.json", JSON.stringify({ ranAt: new Date().toISOString(), results }, null, 2));
console.log("Saved reports/probe-results.json");
