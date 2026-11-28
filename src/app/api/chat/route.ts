/**
 * POST /api/chat
 * Streamed air quality follow-up assistant grounded in the user's plan.
 */

import { z } from "zod";
import { apiRateLimiter } from "@/lib/rate-limit";
import { logger } from "@/lib/logger";
import { getLlmProvider } from "@/services/llm/provider";
import { planOutputSchema, type PlanOutput, type ChatMessage } from "@/services/llm/types";
import { checkChatScope, getOutOfScopeReply } from "@/domain/scope-guard";
import {
  checkRateLimit,
  handleRouteError,
  parseOrBadRequest,
  readJsonBody,
} from "../_lib/api-helpers";

export const dynamic = "force-dynamic";

const chatRequestSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().trim().min(1).max(2000),
      }),
    )
    .min(1)
    .max(20),
  planContext: planOutputSchema.optional(),
});

function createGuardedStream(
  messages: ChatMessage[],
  planContext?: PlanOutput,
): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  const lastUserMessage = messages[messages.length - 1]?.content ?? "";
  const scope = checkChatScope(lastUserMessage);

  if (!scope.inScope) {
    return new ReadableStream({
      start(controller) {
        controller.enqueue(encoder.encode(getOutOfScopeReply()));
        controller.close();
      },
    });
  }

  const provider = getLlmProvider();
  return new ReadableStream({
    async start(controller) {
      try {
        for await (const chunk of provider.streamChat(messages, planContext)) {
          controller.enqueue(encoder.encode(chunk));
        }
        controller.close();
      } catch (streamError) {
        logger.error("chat_stream_error", { error: String(streamError) });
        controller.error(streamError);
      }
    },
  });
}

/**
 * POST /api/chat: stream a scope-guarded answer to an air-quality question,
 * grounded in the user's plan when one is supplied.
 */
export async function POST(request: Request): Promise<Response> {
  try {
    const { remaining } = checkRateLimit(
      request.headers,
      apiRateLimiter,
      "Too many chat messages. Please wait a moment.",
    );
    const body = parseOrBadRequest(
      chatRequestSchema,
      await readJsonBody(request),
      "Invalid messages",
    );
    const stream = createGuardedStream(body.messages, body.planContext);
    return new Response(stream, {
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-cache",
        "Transfer-Encoding": "chunked",
        "X-RateLimit-Remaining": String(remaining),
      },
    });
  } catch (error) {
    return handleRouteError(error, "api_chat_error", "Chat service unavailable");
  }
}
