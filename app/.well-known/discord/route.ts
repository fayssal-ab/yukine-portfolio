// Proves to Discord that this domain belongs to the owner, so it can be shown
// as a connection on the Discord profile. Public value, not a secret.
export const dynamic = "force-static";

export function GET() {
  return new Response("dh=755531aec8c7d2a935816245164e6ec019056566", {
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
}
