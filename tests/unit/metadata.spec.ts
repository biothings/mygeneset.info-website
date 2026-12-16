import { expect } from "chai";
import { getMetadata, getUsage } from "@/api/metadata";
import { mockFetch } from "./fetch-mock";

describe("Source metadata", () => {
  let fetch: ReturnType<typeof mockFetch>;

  beforeEach(() => {
    fetch = mockFetch();
  });
  afterEach(() => fetch.restore());

  it("preserves source counts, refresh dates, and explicit license information", async () => {
    fetch.json({
      stats: { total: 100, curated: 80, user: 15, anonymous: 5 },
      src: {
        ctd: {
          stats: { ctd: 80 },
          description: "CTD",
          upload_date: "2026-12-01T00:00:00Z",
          license: "CTD Legal Notices",
          license_url: "https://ctdbase.org/about/legal.jsp",
        },
      },
    });
    const metadata = await getMetadata();

    expect(metadata.stats.total).to.equal(100);
    expect(metadata.curatedSources).to.deep.equal(["ctd"]);
    expect(metadata.curatedMeta.ctd).to.include({
      count: 80,
      license: "CTD Legal Notices",
      licenseUrl: "https://ctdbase.org/about/legal.jsp",
    });
    expect(metadata.curatedMeta.ctd.uploaded?.toISOString()).to.equal(
      "2026-12-01T00:00:00.000Z"
    );
  });

  it("labels a custom license when only its URL is available", async () => {
    fetch.json({
      stats: {},
      src: { ctd: { stats: {}, license_url: "https://example.test/license" } },
    });

    expect((await getMetadata()).curatedMeta.ctd.license).to.equal(
      "Customized License"
    );
  });

  it("keeps absent licenses and dates empty instead of inventing values", async () => {
    fetch.json({ stats: {}, src: { go: { stats: {} } } });
    const { go } = (await getMetadata()).curatedMeta;

    expect(go.license).to.equal("");
    expect(go.licenseUrl).to.equal("");
    expect(go.uploaded).to.equal(undefined);
    expect(go.downloaded).to.equal(undefined);
    expect(go.count).to.equal(0);
  });

  it("reads usage for MyGeneset without mixing in other services", async () => {
    fetch.json({
      "mygeneset.info": { no_of_requests: 42, no_of_unique_ips: 7 },
      "mygene.info": { no_of_requests: 999, no_of_unique_ips: 99 },
    });

    expect(await getUsage()).to.deep.equal({ requests: 42, ips: 7 });
  });

  it("defaults missing usage statistics to zero", async () => {
    fetch.json({});
    expect(await getUsage()).to.deep.equal({ requests: 0, ips: 0 });
  });
});
