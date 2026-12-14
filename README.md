# `processAPIError` on an output processor is never called

A processor implements `processOutputStep` and `processAPIError`. It is registered in `outputProcessors`, then in `errorProcessors`. The stub model rejects every call with a 400. No network and no API key.

```sh
npm install
npm run repro
```

Output on `@mastra/core` 1.89.0:

```
Agent        outputProcessors: model calls=1, processAPIError calls=0, stream error="Bad Request: invalid request"
Agent        errorProcessors : model calls=1, processAPIError calls=1, stream error="Bad Request: invalid request"
DurableAgent outputProcessors: model calls=1, processAPIError calls=0, stream error="Bad Request: invalid request"
DurableAgent errorProcessors : model calls=1, processAPIError calls=1, stream error="Bad Request: invalid request"
```

In `outputProcessors` the hook never runs, and nothing is logged. The agent wraps output processors into one processor workflow, and `ProcessorRunner.runProcessAPIError` skips workflows.
