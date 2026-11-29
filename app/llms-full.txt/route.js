import { llmsFullTxt, llmsHeaders } from "../llms-lib";
export const dynamic = "force-static";
export function GET() {
  return new Response(llmsFullTxt(), { headers: llmsHeaders() });
}
