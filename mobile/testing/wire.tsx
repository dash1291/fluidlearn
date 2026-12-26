import { useLesson } from '@/agent/useLesson';
import type { PlanDesignActions } from '@/agent/usePlanDesign';
import { LessonProvider } from '@/cards/lessonContext';
import { VerdictProvider } from '@/cards/verdicts';
import { MessageList } from '@/screens/learn/MessageList';

import type { StreamFixture } from './fakeStream';

// A stream the server would send for one card: the tool call, then paused with the assistant message that holds it.
export function cardStream(toolCallId: string, toolName: string, args: Record<string, unknown>): StreamFixture {
  const call = { type: 'tool_call', toolCallId, toolName, args };
  const paused = {
    type: 'paused',
    messages: [{ role: 'assistant', content: [{ type: 'toolCall', id: toolCallId, name: toolName, arguments: args }] }],
  };
  return {
    description: `${toolName} then paused`,
    chunks: [`data: ${JSON.stringify(call)}\n\n`, `data: ${JSON.stringify(paused)}\n\n`],
  };
}

export function LessonHarness({ plan }: { plan?: PlanDesignActions }) {
  const { displayItems, isStreaming, submitExerciseResult } = useLesson({
    language: 'kannada',
    languageName: 'Kannada',
    initialMessages: [],
  });
  return (
    <LessonProvider value={{ languageName: 'Kannada', plan }}>
      <VerdictProvider>
        <MessageList items={displayItems} isStreaming={isStreaming} onSubmit={submitExerciseResult} />
      </VerdictProvider>
    </LessonProvider>
  );
}
