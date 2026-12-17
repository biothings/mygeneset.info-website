const metadata = {
  stats: { total: 100, curated: 80, user: 15, anonymous: 5 },
  src: {
    ctd: {
      description: "CTD",
      stats: { ctd: 40 },
      upload_date: "2026-12-01T00:00:00Z",
      license: "CTD Legal Notices",
      license_url: "https://ctdbase.org/about/legal.jsp",
    },
    go: {
      description: "Gene Ontology",
      stats: { go: 40 },
      upload_date: "2026-12-05T00:00:00Z",
    },
  },
};

const visit = (path = "/", cached) =>
  cy.visit(path, {
    onBeforeLoad(window) {
      window.sessionStorage.clear();
      if (cached)
        window.sessionStorage.setItem(
          "mygeneset:homepage-examples:https://mygeneset.info/v1",
          JSON.stringify(cached)
        );
    },
  });

beforeEach(() => {
  cy.intercept("GET", "https://www.googletagmanager.com/**", {
    statusCode: 204,
  });
  cy.intercept("GET", "https://fonts.googleapis.com/**", { body: "" });
  cy.intercept("GET", "https://use.fontawesome.com/**", {
    body: "",
    headers: { "content-type": "text/css", "cache-control": "no-store" },
  }).as("fontAwesome");
  cy.intercept("GET", "https://platform.twitter.com/**", {
    statusCode: 204,
  }).as("twitterWidget");
  cy.intercept("GET", "https://buttons.github.io/**", {
    statusCode: 204,
  }).as("githubWidget");
  cy.intercept("GET", "https://mygeneset.info/v1/metadata", {
    body: metadata,
  }).as("metadata");
  cy.intercept("GET", "https://mygeneset.info/user_info", { body: {} });
  cy.intercept("GET", "https://biothings-data.s3.us-west-2.amazonaws.com/**", {
    body: { "mygeneset.info": { no_of_requests: 42, no_of_unique_ips: 7 } },
  });
  cy.intercept("POST", "https://mygeneset.info/v1/query", {
    body: [
      {
        query: "ctd",
        source: "ctd",
        _id: "ctd:1",
        name: "CTD example",
        count: 42,
      },
      { query: "go", source: "go", _id: "go:1", name: "GO example", count: 7 },
    ],
  }).as("curated");
  cy.intercept("GET", "https://mygeneset.info/v1/query*", {
    body: {
      total: 1,
      hits: [
        {
          _id: "mygst:HC2qFx",
          name: "Public user example",
          is_public: true,
          count: 3,
          updated: "2026-12-02T00:00:00Z",
        },
      ],
    },
  }).as("userExample");
});

it("renders curated examples and a public user example from the API", () => {
  visit();
  cy.wait(["@metadata", "@curated", "@userExample"]);
  cy.title().should("equal", "Home | My Geneset");
  cy.get("tbody tr").should("have.length", 3);
  cy.get("tbody tr").first().should("contain", "GO example");
  cy.contains("a", "CTD example").should(
    "have.attr",
    "href",
    "/geneset/ctd%3A1"
  );
  cy.contains("tbody tr", "Public user example").should(
    "contain",
    "User Curated Source"
  );
  cy.get('time[datetime="2026-12-05T00:00:00.000Z"]').should("exist");
  cy.get("@curated").then(({ request }) => {
    const params = new URLSearchParams(request.body);
    expect(params.get("include")).to.equal("curated");
    expect(params.get("scopes")).to.equal("source");
  });
});

it("shows a useful warning when metadata is unavailable", () => {
  cy.intercept("GET", "https://mygeneset.info/v1/metadata", {
    statusCode: 503,
  });
  visit();
  cy.contains("Curated geneset examples are unavailable.").should("be.visible");
  cy.get("header").should("be.visible");
});

it("keeps cached curated examples visible when refreshing fails", () => {
  cy.intercept("POST", "https://mygeneset.info/v1/query", { statusCode: 503 });
  visit("/", {
    savedAt: Date.now(),
    curated: [
      {
        id: "ctd:cached",
        name: "Cached CTD example",
        count: 42,
        sourceName: "CTD",
        dateLabel: "Source refreshed",
      },
    ],
  });
  cy.contains("Showing the last available curated geneset examples.").should(
    "be.visible"
  );
  cy.contains("a", "Cached CTD example").should("be.visible");
});

it("does not display private user examples", () => {
  cy.intercept("GET", "https://mygeneset.info/v1/query*", {
    body: {
      total: 1,
      hits: [{ _id: "private:1", name: "Private example", is_public: false }],
    },
  }).as("privateExamples");
  visit();
  cy.wait(["@curated", "@privateExamples", "@privateExamples"]);
  cy.contains("a", "CTD example").should("be.visible");
  cy.get("tbody tr").should("have.length", 2);
  cy.contains("Private example").should("not.exist");
});

it("loads the about route and all team portrait assets directly", () => {
  visit("/about");
  cy.wait(["@fontAwesome", "@twitterWidget", "@githubWidget"]);
  cy.title().should("equal", "About | My Geneset");
  cy.get("img.image")
    .should("have.length.at.least", 1)
    .each(($image) => {
      cy.wrap($image).should(($loaded) => {
        expect($loaded[0].naturalWidth).to.be.greaterThan(0);
      });
    });
});
