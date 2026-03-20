# MindCore Behavior Learning Engine

User behavior pattern recognition and prediction for MindCore - Feature 3: Second Brain.

## Overview

Behavior Learning Engine analyzes user interaction patterns to build a personalized model:
- **Event Collection**: Track user interactions (commands, file operations, app usage)
- **Pattern Mining**: Discover frequent sequences and temporal patterns
- **Behavior Prediction**: Predict next actions based on context
- **Adaptive Learning**: Continuously update models from new data

## Architecture

```
mindcore/behavior/
├── types.ts        # Event types and behavior models
├── collector.ts    # Event collection from spatial engine
├── analyzer.ts     # Pattern mining using Markov chains
├── predictor.ts    # Behavior prediction API
├── engine.ts       # Main orchestrator
└── index.ts        # Public API
```

## Dependencies

- `simple-statistics` - Statistical analysis (optional)
- Built-in Map/Set for frequency counting
- No ML libraries required - uses lightweight Markov chains

## Usage

```typescript
import { BehaviorEngine } from './mindcore/behavior/index.js';
import { DataBank } from './mindcore/databank/index.js';

const bank = await DataBank.open({ password: '...' });
const behavior = new BehaviorEngine(bank);

await behavior.start();

// Get predictions
const predictions = await behavior.predictNextActions({
  timeOfDay: 'morning',
  location: 'office',
  currentApp: 'vscode'
});

console.log(predictions); // [{ action: 'open-email', confidence: 0.85 }, ...]
```

## Pattern Types

- **Temporal Patterns**: Time-based routines (morning coffee → check email)
- **Sequential Patterns**: Action sequences (save file → commit → push)
- **Contextual Patterns**: Location/app-based behaviors
