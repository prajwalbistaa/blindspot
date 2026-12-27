import { NextRequest } from "next/server";
import { runBlindSpotAgent } from "@/lib/agent-runner";
import { AgentRunInput, AgentTraceEvent } from "@/lib/types";

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function POST(req: NextRequest) {
  let body: AgentRunInput;
  try {
    body = (await req.json()) as AgentRunInput;
  } catch {
    return Response.json({ error: "Invalid JSON request body." }, { status: 400 });
  }

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const sendEvent = (evt: AgentTraceEvent) => {
        const line = `data: ${JSON.stringify(evt)}\n\n`;
        controller.enqueue(encoder.encode(line));
      };

      try {
        // Add a short delay so progress events remain visible in the interface.
        await runBlindSpotAgent(body, (evt) => {
          sendEvent(evt);
        });
        await sleep(30);
      } catch (err) {
        const message = err instanceof Error ? err.message : "Audit execution failed.";
        sendEvent({
          id: `err-${Date.now()}`,
          timestamp: new Date().toISOString(),
          kind: "error",
          phase: "Error",
          title: "Audit execution interrupted",
          detail: message,
          status: "error",
        });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
