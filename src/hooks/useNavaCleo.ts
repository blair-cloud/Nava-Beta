import { useState, useCallback, useRef, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import timetableJson from "@/data/timetable.json";

interface Message {
  role: "user" | "assistant";
  content: string;
}

export function useNavaCleo() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    // Cleanup on unmount
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, []);

  const sendMessage = useCallback(
    async (userMessage: string) => {
      if (!userMessage.trim() || isLoading) return;

      const newUserMessage: Message = { role: "user", content: userMessage };
      setMessages((prev) => [...prev, newUserMessage]);
      setIsLoading(true);

      // Local schedule intent handling: if the user asks about their timetable
      try {
        const schedulePatterns = [
          /next class/i,
          /what(?:'s| is) my next class/i,
          /what to study/i,
          /study (?:today|tomorrow|this week)?/i,
          /when.*class/i,
          /my timetable/i,
          /what(?:'s| is) my schedule/i,
        ];

        const isScheduleIntent = schedulePatterns.some((r) =>
          r.test(userMessage)
        );

        if (isScheduleIntent) {
          // Attempt to get user coh/section from metadata
          const {
            data: { user },
          } = await supabase.auth.getUser();

          // Try to locate the timetable root and keys
          const root =
            (timetableJson as any)["Term_1_AY_2025/2026_Timetable"] ||
            timetableJson;

          // helper: find cohort key mentioned in text
          const findCohortInText = (text: string) => {
            const keys = Object.keys(root || {});
            for (const k of keys) {
              if (
                text
                  .toLowerCase()
                  .includes(k.toLowerCase().replace(/[_]/g, " ")) ||
                text.toLowerCase().includes(k.toLowerCase())
              ) {
                return k;
              }
            }
            return null;
          };

          const userCohort = (user as any)?.user_metadata?.cohort || null;
          const userSection = (user as any)?.user_metadata?.section || null;

          // Try to infer from message
          let cohortKey = userCohort || findCohortInText(userMessage) || null;
          if (!cohortKey && userCohort && userSection)
            cohortKey = `${userCohort}_${userSection}`;

          // If cohortKey still not found, ask user
          if (!cohortKey) {
            setMessages((prev) => [
              ...prev,
              {
                role: "assistant",
                content:
                  "I can help with your timetable — please tell me your cohort and section (for example: `BAPM_2025_Section_A`).",
              },
            ]);
            setIsLoading(false);
            return;
          }

          // root[cohortKey] may be nested differently (some data keys are like "BAPM_2025_Section_A")
          const cohortObj = (root as any)[cohortKey] || null;
          if (!cohortObj) {
            // try partial match
            const keys = Object.keys(root || {});
            const matched = keys.find((k) =>
              k.toLowerCase().includes(cohortKey!.toLowerCase())
            );
            if (matched) {
              cohortKey = matched;
            }
          }

          const cohort = (root as any)[cohortKey];
          if (!cohort) {
            setMessages((prev) => [
              ...prev,
              {
                role: "assistant",
                content: `I couldn't find timetable info for "${cohortKey}". Please double-check the cohort/section name.`,
              },
            ]);
            setIsLoading(false);
            return;
          }

          // helpers to parse and format
          const daysOfWeek = [
            "Sunday",
            "Monday",
            "Tuesday",
            "Wednesday",
            "Thursday",
            "Friday",
            "Saturday",
          ];
          const parseStartMinutes = (timeRange: string) => {
            // formats like "9:00-10:00" or "08:00-00:00"
            try {
              const start = timeRange.split("-")[0].trim();
              const [h, m] = start.split(":").map((s) => parseInt(s, 10));
              if (isNaN(h) || isNaN(m)) return null;
              return h * 60 + m;
            } catch {
              return null;
            }
          };

          const getTodayName = (offset = 0) => {
            const now = new Date();
            now.setDate(now.getDate() + offset);
            return daysOfWeek[now.getDay()];
          };

          const sessionsForDay = (dayName: string) => {
            const d = cohort[dayName] || {};
            return Object.entries(d).map(
              ([key, val]) => ({ key, data: val } as any)
            );
          };

          const formatSession = (s: any) => {
            return `${s.data.Course} — ${s.data.Type} — ${s.data.Time} (${
              s.data.Instructor
            }${s.data.Classroom ? " • " + s.data.Classroom : ""})`;
          };

          // Decide which answer to produce
          let reply = "";
          if (/next class/i.test(userMessage)) {
            // find next upcoming session from now
            const now = new Date();
            const todayIndex = now.getDay(); // 0 Sun
            const minutesNow = now.getHours() * 60 + now.getMinutes();

            const upcoming: Array<{
              dayOffset: number;
              start: number;
              session: any;
            }> = [];

            for (let offset = 0; offset < 8; offset++) {
              const dayName = getTodayName(offset);
              const list = sessionsForDay(dayName);
              for (const s of list) {
                const start = parseStartMinutes(s.data.Time || "0:00-0:00");
                if (start === null) continue;
                if (offset === 0 && start <= minutesNow) continue; // skip past
                upcoming.push({
                  dayOffset: offset,
                  start,
                  session: { dayName, ...s },
                });
              }
            }

            if (upcoming.length === 0) {
              reply =
                "I could not find any upcoming sessions in your timetable for the rest of the week.";
            } else {
              upcoming.sort(
                (a, b) => a.dayOffset - b.dayOffset || a.start - b.start
              );
              const next = upcoming[0];
              reply = `Your next class is on ${
                next.session.dayName
              }: ${formatSession(next.session)}.`;
            }
          } else if (/tomorrow/i.test(userMessage)) {
            const dayName = getTodayName(1);
            const list = sessionsForDay(dayName);
            if (list.length === 0)
              reply = `You have no sessions on ${dayName}.`;
            else
              reply =
                `Sessions on ${dayName}:\n` +
                list.map(formatSession).join("\n");
          } else if (
            /today/i.test(userMessage) ||
            /what to study/i.test(userMessage) ||
            /study/i.test(userMessage)
          ) {
            const dayName = getTodayName(0);
            const list = sessionsForDay(dayName);
            if (list.length === 0)
              reply = `You have no sessions today (${dayName}). Good day to catch up or review.`;
            else
              reply =
                `Today (${dayName}) you have:\n` +
                list.map(formatSession).join("\n");
          } else {
            // fallback: give a compact weekly summary
            const weekDays = [
              "Monday",
              "Tuesday",
              "Wednesday",
              "Thursday",
              "Friday",
              "Saturday",
              "Sunday",
            ];
            const lines: string[] = [];
            for (const d of weekDays) {
              const list = sessionsForDay(d);
              if (list.length === 0) continue;
              lines.push(
                `${d}: ${list
                  .map((s: any) => s.data.Course + " @ " + s.data.Time)
                  .join(" ; ")}`
              );
            }
            if (lines.length === 0)
              reply = "No scheduled sessions found for this cohort/section.";
            else reply = "Weekly summary:\n" + lines.join("\n");
          }

          setMessages((prev) => [
            ...prev,
            { role: "assistant", content: reply },
          ]);
          setIsLoading(false);
          return;
        }
      } catch (err) {
        // If any local handling fails, continue to normal flow below
        console.error("Local schedule handling error:", err);
      }

      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) throw new Error("User not authenticated");

        abortControllerRef.current = new AbortController();

        const CHAT_URL = `${
          import.meta.env.VITE_SUPABASE_URL
        }/functions/v1/nava-cleo-chat`;

        const response = await fetch(CHAT_URL, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${
              import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
            }`,
          },
          body: JSON.stringify({
            messages: [...messages, newUserMessage],
            userId: user.id,
          }),
          signal: abortControllerRef.current.signal,
        });

        if (!response.ok || !response.body) {
          throw new Error("Failed to start stream");
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let textBuffer = "";
        let streamDone = false;
        let assistantContent = "";

        // Add assistant message placeholder
        setMessages((prev) => [...prev, { role: "assistant", content: "" }]);

        while (!streamDone) {
          const { done, value } = await reader.read();
          if (done) break;

          textBuffer += decoder.decode(value, { stream: true });

          let newlineIndex: number;
          while ((newlineIndex = textBuffer.indexOf("\n")) !== -1) {
            let line = textBuffer.slice(0, newlineIndex);
            textBuffer = textBuffer.slice(newlineIndex + 1);

            if (line.endsWith("\r")) line = line.slice(0, -1);
            if (line.startsWith(":") || line.trim() === "") continue;
            if (!line.startsWith("data: ")) continue;

            const jsonStr = line.slice(6).trim();
            if (jsonStr === "[DONE]") {
              streamDone = true;
              break;
            }

            try {
              const parsed = JSON.parse(jsonStr);
              const content = parsed.choices?.[0]?.delta?.content as
                | string
                | undefined;
              if (content) {
                assistantContent += content;
                setMessages((prev) => {
                  const newMessages = [...prev];
                  const lastMessage = newMessages[newMessages.length - 1];
                  if (lastMessage?.role === "assistant") {
                    lastMessage.content = assistantContent;
                  }
                  return newMessages;
                });
              }
            } catch {
              // Incomplete JSON, buffer it
              textBuffer = line + "\n" + textBuffer;
              break;
            }
          }
        }

        // Final flush
        if (textBuffer.trim()) {
          for (let raw of textBuffer.split("\n")) {
            if (!raw || raw.startsWith(":") || raw.trim() === "") continue;
            if (!raw.startsWith("data: ")) continue;
            const jsonStr = raw.slice(6).trim();
            if (jsonStr === "[DONE]") continue;
            try {
              const parsed = JSON.parse(jsonStr);
              const content = parsed.choices?.[0]?.delta?.content as
                | string
                | undefined;
              if (content) {
                assistantContent += content;
                setMessages((prev) => {
                  const newMessages = [...prev];
                  const lastMessage = newMessages[newMessages.length - 1];
                  if (lastMessage?.role === "assistant") {
                    lastMessage.content = assistantContent;
                  }
                  return newMessages;
                });
              }
            } catch {
              /* ignore */
            }
          }
        }
      } catch (error: any) {
        if (error.name !== "AbortError") {
          console.error("Error sending message:", error);
          setMessages((prev) => [
            ...prev,
            {
              role: "assistant",
              content: "Sorry, I encountered an error. Please try again.",
            },
          ]);
        }
      } finally {
        setIsLoading(false);
        abortControllerRef.current = null;
      }
    },
    [messages, isLoading]
  );

  const clearMessages = useCallback(() => {
    setMessages([]);
  }, []);

  const toggleChat = useCallback(() => {
    setIsOpen((prev) => !prev);
  }, []);

  const closeChat = useCallback(() => {
    setIsOpen(false);
  }, []);

  return {
    messages,
    isLoading,
    isOpen,
    sendMessage,
    clearMessages,
    toggleChat,
    closeChat,
  };
}
