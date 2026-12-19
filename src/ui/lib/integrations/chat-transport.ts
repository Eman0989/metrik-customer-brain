import { DefaultChatTransport } from "ai";
import { ChatRequest, type ChatInput, type MetrikMessage } from "@ui/types/chat";

// Read the current tab's selection on every send. Never replay data or tool parts.
export function chatTransport(selection: () => Omit<ChatInput, "messages">) {
  let lastMode: string | undefined;
  let resetAt = 0;
  let lastId: string | undefined;
  return new DefaultChatTransport<MetrikMessage>({
    api: "/api/chat",
    prepareSendMessagesRequest: ({ messages, id }) => {
      const options = selection(),
        mode = options.mode ?? "internal_analyst";
      if (lastMode !== undefined && lastMode !== mode) resetAt = Math.max(0, messages.length - 1);
      else if (lastId !== id || messages.length <= resetAt) resetAt = 0;
      lastMode = mode;
      lastId = id;
      const history = messages
        .slice(resetAt)
        .filter((m) => m.role === "user" || m.role === "assistant")
        .slice(-10)
        .map((m) => ({
          role: m.role,
          content: m.parts
            .filter((p) => p.type === "text")
            .map((p) => p.text)
            .join("\n"),
        }))
        .map((m) => (m.role === "assistant" ? { ...m, content: m.content.slice(0, 600) } : m))
        .filter((m) => m.content.trim());
      const prior =
        mode === "customer_consultant"
          ? history
              .slice(0, -1)
              .reverse()
              .filter((m) => m.role === "user")
              .map(
                (m) =>
                  m.content.match(/\b(\d{1,5})\s+(?:active )?(?:users|employees|people|seats)\b/i)?.[1],
              )
              .find(Boolean)
          : undefined;
      return {
        body: ChatRequest.parse({
          conversation_id: id,
          ...(prior ? { previous_target_users: Number(prior) } : {}),
          ...options,
          messages: mode === "customer_consultant" ? history.slice(-1) : history,
        }),
      };
    },
  });
}
