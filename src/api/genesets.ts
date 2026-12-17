import { request } from ".";
import { mygeneset } from ".";
import { _Gene, Gene, mapGene } from "./genes";

// from backend
export interface _Geneset {
  _id?: string;
  name?: string;
  author?: string;
  source?: string;
  created?: string;
  updated?: string;
  description?: string;
  is_public?: boolean;
  genes?: Array<_Gene>;
  count?: number;
  msigdb?: {
    category: {
      name: string;
    };
  };
}

// for frontend
export interface Geneset {
  id: string;
  name: string;
  author?: string;
  source?: string;
  created?: Date;
  updated?: Date;
  description: string;
  isPublic: boolean;
  genes: Array<Gene>;
  count: number;
  category?: string;
}

// convert backend format to desired frontend format
const mapGeneset = (geneset: _Geneset): Geneset => ({
  id: String(geneset._id || ""),
  name: geneset.name || "",
  author: geneset.author || "",
  source: geneset.source || "",
  created: geneset.created ? new Date(geneset.created) : undefined,
  updated: geneset.updated ? new Date(geneset.updated) : undefined,
  description: geneset.description || "",
  isPublic: !!geneset.is_public,
  genes: geneset.genes?.map(mapGene) || [],
  count: geneset.count || 0,
  category: geneset.msigdb?.category?.name || undefined,
});

// look up geneset from id
export const lookupGeneset = async (id: string): Promise<Geneset> => {
  // params
  const params = new URLSearchParams();
  params.set("fields", "all");
  params.set(
    "always_list",
    [
      "genes",
      "genes.symbol",
      "genes.alias",
      "genes.ncbigene",
      "genes.entrezgene",
      "genes.ensembl",
      "genes.ensemblgene",
      "genes.uniprot",
    ].join(",")
  );

  // request
  const url = `${mygeneset}/geneset/${id}?${params.toString()}`;
  const response = await request<_Geneset>(url, "lookupGeneset");

  return mapGeneset(response);
};

// search genesets by keyword, species, etc
export const searchGenesets = async (
  type: string,
  query?: string,
  species?: Array<string>,
  sort?: {
    col: string;
    dir: "up" | "down" | "";
  } | null,
  start?: number,
  perPage?: number
): Promise<SearchResult> => {
  // params
  const params = new URLSearchParams();

  // dynamic params
  if (query) params.set("q", query);
  if (species?.length) params.set("species", species.join(","));
  if (sort) params.set("sort", (sort.dir === "down" ? "-" : "") + sort.col);
  if (start) params.set("from", String(start));
  if (perPage) params.set("size", String(perPage));
  else params.set("size", "100");

  // static params
  params.set("fields", "all");
  params.set(
    "always_list",
    [
      "genes",
      "genes.symbol",
      "genes.alias",
      "genes.ncbigene",
      "genes.entrezgene",
      "genes.ensembl",
      "genes.ensemblgene",
      "genes.uniprot",
    ].join(",")
  );

  // request
  const url = `${mygeneset}/query?${params.toString()}`;
  const response = await request<SearchResponse>(url, type);

  return { total: response.total, genesets: response.hits.map(mapGeneset) };
};

export const getCuratedGenesetExamples = async (
  sources: string[],
  signal: AbortSignal
): Promise<Geneset[]> => {
  if (!sources.length) return [];

  const body = new URLSearchParams({
    q: sources.join(","),
    scopes: "source",
    include: "curated",
    fields: "name,source,count",
    size: "1",
  });
  const hits = await request<Array<_Geneset & { query: string }>>(
    `${mygeneset}/query`,
    "getCuratedGenesetExamples",
    { body, method: "POST", signal }
  );
  return hits
    .filter((hit) => hit._id && hit.source === hit.query)
    .map(mapGeneset);
};

const preferredUserGenesetId = "mygst:HC2qFx";

export const getUserCuratedExample = async (
  signal: AbortSignal
): Promise<Geneset | undefined> => {
  const params = new URLSearchParams({
    q: `is_public:true AND _id:"${preferredUserGenesetId}"`,
    include: "user",
    fields: "name,count,is_public,created,updated",
    size: "1",
  });

  async function findExample() {
    const { hits } = await request<SearchResponse>(
      `${mygeneset}/query?${params}`,
      "getUserCuratedExample",
      { signal }
    );
    const hit = hits.find((item) => item._id && item.is_public === true);
    return hit ? mapGeneset(hit) : undefined;
  }

  const preferred = await findExample();
  if (preferred) return preferred;

  params.set("q", "is_public:true");
  params.set("sort", "-updated,-created");
  return findExample();
};

// from backend
interface SearchResponse {
  hits: Array<_Geneset>;
  total: number;
}

// for frontend
export interface SearchResult {
  genesets: Array<Geneset>;
  total: number;
}

// create or update a geneset
export const updateGeneset = async (
  fresh: boolean,
  id: string,
  name: string,
  description: string,
  is_public: boolean,
  genes: string[]
) => {
  // headers
  const headers = new Headers();
  headers.set("Content-Type", "application/json");

  // params
  const params = new URLSearchParams();
  let method;
  if (fresh) {
    method = "POST";
  } else {
    method = "PUT";
    params.set("gene_operation", "replace");
  }

  // body
  const data = {
    name,
    description,
    is_public,
    genes,
  };

  const url = `${mygeneset}/user_geneset/${id}?${params.toString()}`;
  const type = "updateGeneset";
  const body = JSON.stringify(data);

  // make request
  const response = await request<_Geneset>(url, type, { body, method });
  console.info(response);
  return response;
};

// delete geneset
export const deleteGeneset = async (id: string) => {
  const url = `${mygeneset}/user_geneset/${id}`;
  const type = "deleteGeneset";
  const method = "DELETE";

  // make request
  const response = await request(url, type, { method });
  console.info(response);
};
