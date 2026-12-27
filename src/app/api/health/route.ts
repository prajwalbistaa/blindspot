export async function GET() {
  return Response.json({
    ok: true,
    service: "BlindSpot Accessibility Auditor",
    llmConfigured: Boolean(process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY),
  });
}
