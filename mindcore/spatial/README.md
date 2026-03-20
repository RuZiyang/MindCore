# MindCore Spatial Awareness Engine

Environmental topology engine for MindCore - Feature 1: Environmental Brain.

## Overview

Spatial Awareness Engine provides AI with physical and digital environmental perception:
- **File System Monitoring**: Track file changes, movements, and access patterns
- **Process Monitoring**: Detect running applications and their lifecycle
- **Network Discovery**: Discover LAN devices and monitor network connections
- **Device Context**: Location, posture, and hardware state
- **Environmental Graph**: Unified graph model of all entities and relationships

## Architecture

```
mindcore/spatial/
├── types.ts        # Event types and entity definitions
├── events.ts       # Unified event bus for environmental events
├── graph.ts        # In-memory graph database (using ngraph)
├── monitors/
│   ├── fs.ts       # File system monitoring (uses chokidar)
│   ├── process.ts  # Process monitoring (uses ps-list)
│   └── network.ts  # Network monitoring (uses bonjour, node-arp)
├── engine.ts       # Main orchestrator
└── index.ts        # Public API
```

## Dependencies

- `chokidar` - File system watching (already in OpenClaw)
- `ps-list` - Process listing
- `bonjour` / `@homebridge/ciao` - mDNS service discovery (already in OpenClaw)
- `node-arp` - ARP table for device discovery
- `ngraph.graph` - Lightweight in-memory graph

## Usage

```typescript
import { SpatialEngine } from './mindcore/spatial/index.js';
import { DataBank } from './mindcore/databank/index.js';

const bank = await DataBank.open({ password: '...' });
const spatial = new SpatialEngine(bank);

await spatial.start();

// Query current context
const context = await spatial.getCurrentContext();
console.log(context.location);     // { room: 'office', floor: 2 }
console.log(context.nearbyDevices); // ['printer-laser', 'smart-tv']
console.log(context.activeFiles);   // ['/docs/project.md']

// Subscribe to events
spatial.events.on('file:change', (event) => {
  console.log(`File ${event.path} was ${event.action}`);
});

// Query the environmental graph
const nearby = spatial.graph.findNearby('device:macbook', { type: 'printer', maxHops: 2 });
```

## Event Types

- `file:create|change|delete|move` - File system events
- `process:start|end` - Process lifecycle
- `device:discover|lost` - Network device discovery
- `network:connect|disconnect` - Network interface changes
- `location:change` - Physical location updates
