# MindCore DataBank

Personal encrypted data vault for MindCore - Feature 9: Data Sovereignty.

## Overview

DataBank provides encrypted storage for all MindCore modules with:
- **AES-256-GCM encryption** for data at rest
- **Unified data access layer** with least-privilege API
- **Audit logging** for all data access
- **Export capability** with MindCore-specific format

## Architecture

```
mindcore/databank/
├── crypto.ts       # Encryption/decryption using Node.js crypto
├── store.ts        # SQLite-based encrypted storage
├── types.ts        # TypeScript interfaces
└── index.ts        # Public API exports
```

## Dependencies

- `node:sqlite` - Built-in Node.js SQLite (Node >= 22)
- `node:crypto` - Built-in encryption
- `node:os` - Hardware ID for key derivation

## Usage

```typescript
import { DataBank } from './mindcore/databank/index.js';

const bank = await DataBank.open({ password: 'user-password' });

// Store data with module isolation
await bank.put('spatial', 'device-location', { room: 'office', floor: 2 });

// Retrieve with automatic decryption
const location = await bank.get('spatial', 'device-location');

// Query audit log
const accessLog = await bank.audit.query({ module: 'spatial', since: Date.now() - 86400000 });
```

## Security Model

1. **Key Derivation**: PBKDF2 with 100k iterations, hardware ID as salt
2. **Encryption**: AES-256-GCM with random IV per record
3. **Authentication**: HMAC-SHA256 for integrity verification
4. **Memory Safety**: Sensitive data cleared from memory after use
