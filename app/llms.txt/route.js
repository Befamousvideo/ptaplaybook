import { llmsTxt, llmsHeaders } from "../llms-lib";
export const dynamic = "force-static";
export function GET() {
  return new Response(llmsTxt(), { headers: llmsHeaders() });
}
