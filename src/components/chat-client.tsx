"use client";

import { useChat } from "@ai-sdk/react";
import { useState } from "react";
import {
  PromptInput,
  PromptInputAction,
  PromptInputActions,
  PromptInputTextarea,
} from "./ui/prompt-input";
import { Button } from "@/components/ui/button";
import { ArrowRight, Square } from "lucide-react";
import { Loader } from "@/components/ui/loader";

export function ConversationPromptInput() {
  const [input, setInput] = useState("");
  const { messages, sendMessage, status } = useChat();

  const handleSubmit = () => {
    if (!input.trim()) return;

    sendMessage({ text: input.trim() });
    setInput("");
  };

  const isLoading = status === "submitted" || status === "streaming";

  return (
    <div className="flex h-screen flex-col overflow-hidden">
      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4">
        <div className="mx-auto max-w-2xl space-y-4">
          {messages.map((m) => {
            const content = m.parts
              ?.filter((part: any) => part.type === "text")
              .map((part: any) => part.text)
              .join("");

            return (
              <div
                key={m.id}
                className={`flex flex-col ${
                  m.role === "user" ? "items-end" : "items-start"
                }`}
              >
                {m.role === "assistant" && (
                  <div className="text-sm text-muted-foreground ">
                    Course Assistant
                  </div>
                )}
                <div
                  className={`rounded-lg max-w-[80%] ${
                    m.role === "user"
                      ? "bg-[hsl(26_100%_92%)] text-black px-4 py-2"
                      : "text-neutral-900 dark:bg-neutral-800 dark:text-neutral-100"
                  }`}
                >
                  <div className="whitespace-pre-wrap">{content}</div>
                </div>
              </div>
            );
          })}

          {status === "submitted" && (
            <div className="flex justify-start">
              <div className="flex items-center gap-2">
                <Loader variant="bars" size="sm" />
                <Loader
                  variant="text-shimmer"
                  size="sm"
                  text="Processing Request..."
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Input */}
      <div className="p-4">
        <div className="mx-auto max-w-2xl">
          <PromptInput
            value={input}
            onValueChange={setInput}
            isLoading={isLoading}
            onSubmit={handleSubmit}
            className="bg-background border-border relative w-full rounded border p-1.5 shadow-lg"
          >
            <PromptInputTextarea
              disableAutosize
              placeholder="Say something..."
              className="text-[16px] placeholder:text-[16px] md:text-[16px]"
            />
            <PromptInputActions className="flex h-10 items-center justify-end gap-2">
              <PromptInputAction
                delayDuration={0}
                className="duration-0 data-[state=closed]:duration-0"
                tooltip={isLoading ? "Stop generation" : "Send message"}
              >
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={isLoading ? "Stop generation" : "Send message"}
                  className="h-10 w-10 rounded-none bg-[hsl(26_100%_92%)] p-1 text-[hsl(25_95%_53%)] hover:bg-[hsl(26_100%_92%)] hover:text-[hsl(25_95%_53%)] [&_svg]:size-5 [&_svg]:text-[hsl(25_95%_53%)] [&_svg]:hover:text-[hsl(25_95%_53%)]"
                  disabled={!input.trim()}
                >
                  {isLoading ? (
                    <Square className="fill-[hsl(25_95%_53%)]" />
                  ) : (
                    <ArrowRight />
                  )}
                </Button>
              </PromptInputAction>
            </PromptInputActions>
          </PromptInput>
        </div>
      </div>
    </div>
  );
}
