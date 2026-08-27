import {
	env,
	createExecutionContext,
	waitOnExecutionContext,
	SELF,
} from "cloudflare:test";
import { describe, it, expect } from "vitest";
import worker from "../src/index";

const IncomingRequest = Request<unknown, IncomingRequestCfProperties>;

describe("chat API worker", () => {
	it("includes the chat route in its OpenAPI document", async () => {
		const request = new IncomingRequest("http://example.com/doc");
		const ctx = createExecutionContext();
		const response = await worker.fetch(request, env, ctx);
		await waitOnExecutionContext(ctx);

		expect(response.status).toBe(200);
		const document = (await response.json()) as {
			paths: Record<string, unknown>;
		};
		expect(document.paths).toHaveProperty("/chat/{roomId}/ws");
	});

	it("serves the WebSocket chat client", async () => {
		const response = await SELF.fetch("https://example.com/");
		const html = await response.text();

		expect(response.status).toBe(200);
		expect(response.headers.get("content-type")).toContain("text/html");
		expect(html).toContain("new WebSocket(url)");
	});

	it("serves the Swagger UI", async () => {
		const response = await SELF.fetch("https://example.com/ui");

		expect(response.status).toBe(200);
		expect(response.headers.get("content-type")).toContain("text/html");
	});
});
