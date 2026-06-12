import { describe, it, expect } from "vitest";
import { htmlPage } from "../ui/styles.js";

describe("htmlPage", () => {
	it("returns a complete HTML document", () => {
		const result = htmlPage("Test", "<p>Hello</p>");
		expect(result).toContain("<!DOCTYPE html>");
		expect(result).toContain("<html");
		expect(result).toContain("</html>");
	});

	it("includes the title", () => {
		const result = htmlPage("My Title", "");
		expect(result).toContain("<title>My Title</title>");
	});

	it("includes the body content", () => {
		const result = htmlPage("T", '<div class="card">Content</div>');
		expect(result).toContain('<div class="card">Content</div>');
	});

	it("includes the STYLES CSS", () => {
		const result = htmlPage("T", "");
		expect(result).toContain("<style>");
		expect(result).toContain(".card");
		expect(result).toContain("background: #1e293b");
	});
});
