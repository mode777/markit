import type { StoredConnection } from "../lib/storage/connection";

export const testConnection: StoredConnection = {
  baseUrl: "https://files.example.com",
  vdirId: "vdir-test",
  token: "sf_v1_test_token",
  vdirName: "Notes",
  role: "editor",
  savedAt: "2026-12-13T00:00:00.000Z",
};

export function makeConnectionString({
  baseUrl = "https://files.example.com",
  vdir = "vdir-test",
  token = "sf_v1_test_token",
}: {
  baseUrl?: string;
  vdir?: string;
  token?: string;
} = {}): string {
  const payload = JSON.stringify({ v: 1, url: baseUrl, vdir, token });
  const base64url = btoa(payload)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  return `sfconn_v1_${base64url}`;
}

export function tokenInfoResponse(
  overrides: Partial<{
    id: string;
    name: string;
    vdir: { id: string; name: string };
    role: "viewer" | "editor";
    expires_at: string | null;
    last_used_at: string | null;
    token_hint: string;
  }> = {},
) {
  return {
    id: "token-1",
    name: "Test device",
    vdir: { id: "vdir-test", name: "Notes" },
    role: "editor",
    expires_at: null,
    last_used_at: null,
    token_hint: "sf_v1_…test",
    ...overrides,
  };
}

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}
