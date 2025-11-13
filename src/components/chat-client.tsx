"use client";

import { useChat } from "@ai-sdk/react";
import { useState, useRef, useEffect } from "react";
import {
  PromptInput,
  PromptInputAction,
  PromptInputActions,
  PromptInputTextarea,
} from "./ui/prompt-input";
import { Button } from "@/components/ui/button";
import {
  ArrowRight,
  LoaderIcon,
  Square,
  Sparkle,
  ExternalLink,
} from "lucide-react";
import { Loader } from "@/components/ui/loader";
import { Tool, type ToolPart } from "@/components/ui/tool";
import { Streamdown } from "streamdown";
import {
  ChatContainerRoot,
  ChatContainerContent,
} from "@/components/ui/chat-container";
import { ScrollButton } from "@/components/ui/scroll-button";
import { Source, SourceTrigger, SourceContent } from "@/components/ui/source";
import rehypeRaw from "rehype-raw";
import Link from "next/link";

// Helper function to get friendly tool name for loading states
function getToolLoadingMessage(toolName: string): string {
  const loadingMessages: Record<string, string> = {
    getCourseInfo: "Getting course info",
    getProgramCourses: "Fetching program courses",
    checkCourseEligibility: "Checking eligibility",
    listPrograms: "Listing programs",
  };
  return loadingMessages[toolName] || `Calling ${toolName}`;
}

// Helper function to convert AI SDK message parts to ToolPart format
function convertToToolPart(toolCall: any, toolResult?: any): ToolPart {
  let state: ToolPart["state"];

  if (!toolResult) {
    // Tool call exists but no result yet
    state = "input-streaming";
  } else if (toolResult.result?.error) {
    // Result came back with an error
    state = "output-error";
  } else {
    // Successful result
    state = "output-available";
  }

  return {
    type: toolCall.toolName,
    state,
    input: toolCall.args,
    output: toolResult?.result,
    toolCallId: toolCall.toolCallId,
    errorText: toolResult?.result?.message || toolResult?.result?.error,
  };
}

export function ConversationPromptInput() {
  const [input, setInput] = useState("");
  const { messages, sendMessage, status, stop } = useChat();
  const containerRef = useRef<HTMLDivElement>(null);
  const [viewportHeight, setViewportHeight] = useState("100svh");

  const isLoading = status === "submitted" || status === "streaming";

  // Handle mobile viewport height changes (browser UI showing/hiding)
  useEffect(() => {
    const updateViewportHeight = () => {
      // Use the actual visual viewport height if available, otherwise fall back to svh
      if (window.visualViewport) {
        setViewportHeight(`${window.visualViewport.height}px`);
      } else {
        setViewportHeight("100svh");
      }
    };

    // Set initial height
    updateViewportHeight();

    // Listen for viewport changes (mobile browser UI showing/hiding)
    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", updateViewportHeight);
      return () => {
        window.visualViewport?.removeEventListener(
          "resize",
          updateViewportHeight
        );
      };
    } else {
      // Fallback for browsers without visualViewport API
      window.addEventListener("resize", updateViewportHeight);
      return () => {
        window.removeEventListener("resize", updateViewportHeight);
      };
    }
  }, []);

  const handleSubmit = () => {
    if (isLoading) {
      // Stop the current generation
      stop();
      return;
    }

    if (!input.trim()) return;

    sendMessage({ text: input.trim() });
    setInput("");
  };

  return (
    <div
      className="flex flex-col overflow-hidden"
      style={{ height: viewportHeight }}
    >
      {/* Messages */}
      <div ref={containerRef} className="relative flex-1 overflow-auto min-h-0">
        <ChatContainerRoot className="h-full p-2 sm:p-4">
          <ChatContainerContent
            className={`mx-auto max-w-2xl ${
              messages.length === 0
                ? "h-full items-center justify-center"
                : "space-y-4"
            }`}
          >
            {messages.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-3 text-center">
                <Sparkle className="size-5 fill-[hsl(25_95%_53%)] text-[hsl(25_95%_53%)]" />
                <div className="flex flex-col gap-1">
                  <h2 className="text-lg font-medium text-neutral-900 dark:text-neutral-100">
                    City Tech AI Course Advisor
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    Ask me anything about courses, programs, and eligibility
                  </p>
                </div>
              </div>
            ) : (
              messages.map((m) => {
                const textContent = m.parts
                  ?.filter((part: any) => part.type === "text")
                  .map((part: any) => part.text)
                  .join(" "); // Add space between text parts from different steps

                const toolCalls =
                  m.parts?.filter((part: any) => part.type === "tool-call") ||
                  [];

                const toolResults =
                  m.parts?.filter((part: any) => part.type === "tool-result") ||
                  [];

                // Debug: Log messages to see structure
                if (m.role === "assistant") {
                  console.log("[ChatClient] Assistant message parts:", {
                    id: m.id,
                    partsCount: m.parts?.length,
                    textParts: m.parts?.filter((p: any) => p.type === "text")
                      .length,
                    toolCallParts: toolCalls.length,
                    toolResultParts: toolResults.length,
                    parts: m.parts,
                  });
                }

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

                    {/* Loading state - before tool calls stream in */}
                    {m.role === "assistant" &&
                      !textContent &&
                      toolCalls.length === 0 &&
                      status === "streaming" && (
                        <div className="mb-2 flex items-center border rounded-md gap-2 p-1 px-2">
                          <LoaderIcon className="animate-spin size-4" />
                          <span className="text-sm font-medium text-muted-foreground">
                            Getting information...
                          </span>
                        </div>
                      )}

                    {/* Tool calls - SHOW THEM! */}
                    {toolCalls.length > 0 && (
                      <div className="mb-2 space-y-2">
                        {toolCalls.map((toolCall: any) => {
                          const matchingResult = toolResults.find(
                            (tr: any) => tr.toolCallId === toolCall.toolCallId
                          );
                          return (
                            <Tool
                              key={toolCall.toolCallId}
                              toolPart={convertToToolPart(
                                toolCall,
                                matchingResult
                              )}
                            />
                          );
                        })}
                      </div>
                    )}

                    {/* Text content */}
                    {textContent && (
                      <div
                        className={`rounded-lg max-w-[80%] ${
                          m.role === "user"
                            ? "bg-[hsl(26_100%_92%)] text-black px-4 py-2"
                            : "text-neutral-900 dark:bg-neutral-800 dark:text-neutral-100"
                        }`}
                      >
                        {m.role === "user" ? (
                          <div className="whitespace-pre-wrap">
                            {textContent}
                          </div>
                        ) : (
                          <Streamdown
                            rehypePlugins={[rehypeRaw]}
                            components={
                              {
                                citesource: (props: any) => (
                                  <Source {...props} />
                                ),
                                citetrigger: (props: any) => {
                                  // Convert HTML attributes to React props
                                  const reactProps = {
                                    ...props,
                                    showFavicon:
                                      props.showfavicon === "true" ||
                                      props.showfavicon === true,
                                  };
                                  delete reactProps.showfavicon;
                                  return <SourceTrigger {...reactProps} />;
                                },
                                citecontent: (props: any) => (
                                  <SourceContent {...props} />
                                ),
                              } as any
                            }
                          >
                            {textContent}
                          </Streamdown>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}

            {status === "submitted" && (
              <div className="flex justify-start">
                <div className="flex items-center gap-2">
                  <Loader variant="bars" size="sm" />
                  <Loader
                    variant="text-shimmer"
                    size="sm"
                    text="Analyzing Request..."
                  />
                </div>
              </div>
            )}
          </ChatContainerContent>
          <div className="absolute right-2 sm:right-7 bottom-2 sm:bottom-4">
            <ScrollButton className="shadow-sm" />
          </div>
        </ChatContainerRoot>
      </div>

      {/* Input */}
      <div
        className="flex-shrink-0 px-2 sm:px-4 pt-2 pb-2 sm:pb-4 bg-background"
        style={{ paddingBottom: `max(0.5rem, env(safe-area-inset-bottom))` }}
      >
        <div className="mx-auto max-w-2xl">
          <p className="text-xs sm:text-sm text-muted-foreground flex justify-end items-center mb-1 h-4 sm:h-5">
            <span>Created for CET 4973 by</span>
            <Link
              href="https://www.linkedin.com/in/anthony-ruvinov/"
              target="_blank"
              className="text-primary hover:underline  inline-flex items-center ml-1"
            >
              Anthony Ruvinov <ExternalLink className="size-3.5 ml-1" />
            </Link>
          </p>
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
                  disabled={!isLoading && !input.trim()}
                  onClick={handleSubmit}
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
