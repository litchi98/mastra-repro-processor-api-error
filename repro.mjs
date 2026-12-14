import { Agent } from '@mastra/core/agent'
import { createDurableAgent } from '@mastra/core/agent/durable'
import { Mastra } from '@mastra/core/mastra'
import { InMemoryStore } from '@mastra/core/storage'

// Every model call is rejected by the provider (HTTP 400).
function failingModel() {
  let calls = 0
  const model = {
    specificationVersion: 'v4',
    provider: 'stub',
    modelId: 'stub',
    supportedUrls: {},
    doGenerate: async () => {
      throw new Error('not used')
    },
    doStream: async () => {
      calls++
      throw Object.assign(new Error('Bad Request: invalid request'), { statusCode: 400, isRetryable: false })
    },
  }
  return { model, calls: () => calls }
}

// One processor that records each successful step and each failed call,
// the way the "State lifecycle" docs describe a processor using both hooks.
function stepRecorder() {
  const seen = { outputStep: 0, apiError: 0 }
  const processor = {
    id: 'step-recorder',
    processOutputStep: async ({ messageList }) => {
      seen.outputStep++
      return messageList
    },
    processAPIError: async () => {
      seen.apiError++
    },
  }
  return { processor, seen }
}

for (const durable of [false, true]) {
  for (const lane of ['outputProcessors', 'errorProcessors']) {
    const { model, calls } = failingModel()
    const { processor, seen } = stepRecorder()
    const base = new Agent({ id: 'a', name: 'a', instructions: 'Answer briefly.', model, [lane]: [processor] })
    const agent = durable ? createDurableAgent({ agent: base }) : base
    new Mastra({ agents: { a: agent }, storage: new InMemoryStore(), logger: false })

    let error = ''
    const out = await agent.stream('Hello', { maxSteps: 1 })
    const reader = out.fullStream.getReader()
    for (;;) {
      const { value, done } = await reader.read()
      if (done) break
      if (value.type === 'error') error = String(value.payload?.error?.message ?? value.payload?.error)
      if (value.type === 'finish' || value.type === 'error') break
    }
    out.cleanup?.()
    const name = (durable ? 'DurableAgent' : 'Agent').padEnd(12)
    console.log(
      `${name} ${lane.padEnd(16)}: model calls=${calls()}, processAPIError calls=${seen.apiError}, stream error=${JSON.stringify(error)}`,
    )
  }
}
process.exit(0)
