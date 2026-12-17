export const mockFetch = () => {
  const original = globalThis.fetch;
  const calls: Array<{ url: string; options: RequestInit }> = [];
  const responses: Array<Response | Promise<Response>> = [];

  // Unexpected requests fail instead of reaching the live API.
  globalThis.fetch = async (input, options = {}) => {
    calls.push({ url: String(input), options });
    const response = responses.shift();
    if (!response) throw new Error("Unexpected request: " + String(input));
    return response;
  };

  return {
    calls,
    enqueue: (response: Response | Promise<Response>) =>
      responses.push(response),
    json: (body: unknown) => responses.push(jsonResponse(body)),
    restore: () => {
      globalThis.fetch = original;
    },
  };
};

export const jsonResponse = (body: unknown) =>
  new Response(JSON.stringify(body), {
    headers: { "content-type": "application/json" },
  });

export const deferred = <T>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
};
