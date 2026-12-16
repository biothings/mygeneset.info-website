import { expect } from "chai";
import { isStale, request } from "@/api";
import { deferred, jsonResponse, mockFetch } from "./fetch-mock";

describe("API requests", () => {
  let fetch: ReturnType<typeof mockFetch>;

  beforeEach(() => {
    fetch = mockFetch();
  });
  afterEach(() => fetch.restore());

  it("preserves caller headers and cancellation while disabling cached responses", async () => {
    fetch.json({ saved: true });
    const controller = new AbortController();
    const result = await request("https://example.test/save", "save", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: "Example" }),
      signal: controller.signal,
    });

    expect(result).to.deep.equal({ saved: true });
    const { options } = fetch.calls[0];
    const headers = new Headers(options.headers);
    expect(headers.get("content-type")).to.equal("application/json");
    expect(headers.get("cache-control")).to.equal("no-cache");
    expect(options.cache).to.equal("no-store");
    expect(options.signal).to.equal(controller.signal);
    expect(options.method).to.equal("POST");
  });

  it("rejects unsuccessful HTTP responses", async () => {
    fetch.enqueue(new Response("Unavailable", { status: 503 }));
    const error = await request("https://example.test", "failure").catch(
      (error) => error
    );
    expect(error)
      .to.be.instanceOf(Error)
      .and.have.property("message", "Response not ok");
  });

  it("rejects an older response that arrives after a newer request", async () => {
    const slow = deferred<Response>();
    fetch.enqueue(slow.promise);
    fetch.json({ name: "latest" });

    const older = request("https://example.test/old", "search").catch(
      (error) => error
    );
    const latest = await request("https://example.test/new", "search");
    slow.resolve(jsonResponse({ name: "outdated" }));

    expect(latest).to.deep.equal({ name: "latest" });
    expect(isStale(await older)).to.be.ok;
  });

  it("rejects a response superseded while its JSON body is being read", async () => {
    const body = deferred<unknown>();
    const reading = deferred<void>();
    const response = new Response();
    response.json = () => {
      reading.resolve();
      return body.promise;
    };
    fetch.enqueue(response);
    fetch.json({ name: "latest" });

    const older = request("https://example.test/old", "body-search").catch(
      (error) => error
    );
    await reading.promise;
    await request("https://example.test/new", "body-search");
    body.resolve({ name: "outdated" });

    expect(isStale(await older)).to.be.ok;
  });

  it("allows independent request types to finish out of order", async () => {
    const slow = deferred<Response>();
    fetch.enqueue(slow.promise);
    fetch.json({ usage: 42 });

    const metadata = request("https://example.test/metadata", "metadata");
    const usage = await request("https://example.test/usage", "usage");
    slow.resolve(jsonResponse({ source: "ctd" }));

    expect(await metadata).to.deep.equal({ source: "ctd" });
    expect(usage).to.deep.equal({ usage: 42 });
  });

  it("does not classify unrelated errors as stale requests", () => {
    expect(isStale(new Error("Network unavailable"))).not.to.be.ok;
    expect(isStale(undefined)).not.to.be.ok;
  });
});
