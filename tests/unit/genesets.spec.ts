import { expect } from "chai";
import {
  getCuratedGenesetExamples,
  getUserCuratedExample,
  lookupGeneset,
} from "@/api/genesets";
import { mockFetch } from "./fetch-mock";

describe("Geneset examples", () => {
  let fetch: ReturnType<typeof mockFetch>;
  let signal: AbortSignal;

  beforeEach(() => {
    fetch = mockFetch();
    signal = new AbortController().signal;
  });
  afterEach(() => fetch.restore());

  it("skips the API when there are no curated sources", async () => {
    expect(await getCuratedGenesetExamples([], signal)).to.deep.equal([]);
    expect(fetch.calls).to.have.length(0);
  });

  it("requests curated examples in one batch and rejects missing or mismatched hits", async () => {
    fetch.json([
      { query: "ctd", source: "ctd", _id: "ctd:1", name: "CTD", count: 42 },
      { query: "go", notfound: true },
      { query: "do", source: "ctd", _id: "wrong:1" },
    ]);
    const examples = await getCuratedGenesetExamples(
      ["ctd", "go", "do"],
      signal
    );

    expect(examples.map(({ id }) => id)).to.deep.equal(["ctd:1"]);
    expect(examples[0]).to.include({ name: "CTD", source: "ctd", count: 42 });
    expect(fetch.calls).to.have.length(1);
    const { options } = fetch.calls[0];
    const params = new URLSearchParams(String(options.body));
    expect(options.method).to.equal("POST");
    expect(options.signal).to.equal(signal);
    expect(params.get("q")).to.equal("ctd,go,do");
    expect(params.get("scopes")).to.equal("source");
    expect(params.get("include")).to.equal("curated");
    expect(params.get("size")).to.equal("1");
  });

  it("uses the preferred public example without making a fallback request", async () => {
    fetch.json({
      hits: [
        {
          _id: "mygst:HC2qFx",
          name: "Public example",
          is_public: true,
          updated: "2026-12-01T00:00:00Z",
        },
      ],
    });
    const example = await getUserCuratedExample(signal);

    expect(example?.id).to.equal("mygst:HC2qFx");
    expect(example?.isPublic).to.equal(true);
    expect(example?.updated?.toISOString()).to.equal(
      "2026-12-01T00:00:00.000Z"
    );
    expect(fetch.calls).to.have.length(1);
    const params = new URL(fetch.calls[0].url).searchParams;
    expect(params.get("include")).to.equal("user");
    expect(params.get("q")).to.contain("is_public:true");
    expect(fetch.calls[0].options.signal).to.equal(signal);
  });

  it("falls back to the newest public example when the preferred result is private", async () => {
    fetch.json({ hits: [{ _id: "private:1", is_public: false }] });
    fetch.json({
      hits: [{ _id: "public:2", name: "Fallback", is_public: true }],
    });

    expect((await getUserCuratedExample(signal))?.id).to.equal("public:2");
    expect(fetch.calls).to.have.length(2);
    const params = new URL(fetch.calls[1].url).searchParams;
    expect(params.get("q")).to.equal("is_public:true");
    expect(params.get("sort")).to.equal("-updated,-created");
    expect(params.get("include")).to.equal("user");
    expect(fetch.calls[1].options.signal).to.equal(signal);
  });

  it("returns no example if both searches have no valid public result", async () => {
    fetch.json({ hits: [] });
    fetch.json({ hits: [{ is_public: true }, { _id: "private:1" }] });

    expect(await getUserCuratedExample(signal)).to.equal(undefined);
  });

  it("preserves legacy and current gene identifiers when loading a geneset", async () => {
    fetch.json({
      _id: "ctd:1",
      genes: [
        {
          _id: "1",
          entrezgene: ["1"],
          ensembl: { gene: ["ENSG1"] },
          uniprot: [{ "Swiss-Prot": "P1" }, { TrEMBL: "Q1" }],
        },
        {
          mygene_id: "2",
          ncbigene: ["2"],
          ensemblgene: ["ENSG2"],
          uniprot: ["P2"],
        },
      ],
    });
    const { genes } = await lookupGeneset("ctd:1");

    expect(genes[0]).to.include({ id: "1" });
    expect(genes[0].ncbi).to.deep.equal(["1"]);
    expect(genes[0].ensembl).to.deep.equal(["ENSG1"]);
    expect(genes[0].uniprot).to.deep.equal(["P1", "Q1"]);
    expect(genes[1].id).to.equal("2");
    expect(genes[1].ncbi).to.deep.equal(["2"]);
    expect(genes[1].ensembl).to.deep.equal(["ENSG2"]);
    expect(genes[1].uniprot).to.deep.equal(["P2"]);
  });
});
