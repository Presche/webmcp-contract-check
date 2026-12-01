const probe = document.querySelector('#probe');
async function report(result) {
  probe.textContent = JSON.stringify(result, null, 2);
  const id = new URL(location.href).searchParams.get('id');
  if (id) await fetch('/result?id=' + encodeURIComponent(id), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(result),
  });
}
try {
  const response = await fetch('/baseline.json');
  if (!response.ok) throw new Error('Cannot load the fixture schema');
  const [contract] = (await response.json()).tools;
  const context = document.modelContext;
  if (!context?.registerTool || !context?.getTools || !context?.executeTool) {
    throw new Error('Native WebMCP registration, discovery, or execution is unavailable');
  }
  await context.registerTool({
    ...contract,
    description: 'Reads sample items from an in-memory catalog.',
    async execute(input) {
      const available = new URLSearchParams(location.search).has('regression') ? 'yes' : true;
      return { items: [{ id: 'demo-item', available }].slice(0, input.limit) };
    },
  });
  const tool = (await context.getTools()).find(item => item.name === contract.name);
  if (!tool) throw new Error('Registered tool was not returned by native discovery');
  const input = { limit: 1 };
  const nativeOutput = await context.executeTool(tool, input);
  // This fixture returns an object. Chromium builds may serialize it at the native boundary.
  const encoding = typeof nativeOutput === 'string' ? 'json-string' : 'value';
  const output = encoding === 'json-string' ? JSON.parse(nativeOutput) : nativeOutput;
  const observed = {
    status: 'ok',
    browser: navigator.userAgent,
    encoding,
    tools: [{
      name: tool.name,
      inputSchema: typeof tool.inputSchema === 'string' ? JSON.parse(tool.inputSchema) : tool.inputSchema,
      outputSchema: tool.outputSchema ?? null,
    }],
    cases: [{ tool: tool.name, input, output }],
  };
  await report(observed);
} catch (error) {
  await report({
    status: 'error',
    message: String(error),
  });
}
