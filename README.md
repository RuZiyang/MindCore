# MindCore

**The Cognitive Kernel of Your Digital Existence**

[![Builders: Steven Ru](https://img.shields.io/badge/Builders-Steven_Ru-blue?style=flat-square&logo=github)](https://github.com/RuZiyang)
[![Version: 1.1.0-beta-20260319-1](https://img.shields.io/badge/Version-1.0.0--beta--20260316--1-purple?style=flat-square&logo=semver)](https://github.com/RuZiyang/MindCore)
[![License: MIT](https://img.shields.io/badge/License-MIT-green?style=flat-square&logo=opensourceinitiative)](https://opensource.org/licenses/MIT)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0+-3178c6?style=flat-square&logo=typescript)](https://www.typescriptlang.org/)
[![Node](https://img.shields.io/badge/Node.js-20+-339933?style=flat-square&logo=nodedotjs)](https://nodejs.org/)

---

> **MindCore is not just an AI assistant — it's your digital twin, persistently remembering, spatially aware, and emotionally intelligent.**

Born from the depths of [OpenClaw](https://github.com/openclaw/openclaw) and forged with a singular vision: **to give AI a soul, a body, and a home inside your digital world.**

We tore down the walls of ephemeral chatbots and rebuilt an **offline‑first, privacy‑sovereign, cross‑platform cognitive core** that truly understands you — where you are, what you do, and how you feel.

---

## 🔮 Vision

MindCore is a **next‑generation personalized AI system** that deeply integrates digital and physical spaces. It's not a mere conversational tool; it's a **digital twin** with:

- **Persistent Memory** – Never forgets your knowledge, habits, or conversations.
- **Spatial Awareness** – Knows your devices, files, and surroundings.
- **Behavioral Evolution** – Learns your rhythms and predicts your needs.
- **Data Sovereignty** – Your data, encrypted and local, never leaves your control.
- **Seamless Cross‑Device** – One mind across all your screens.

---

## 🧠 Core Engines

MindCore is built on **eight proprietary engines**, each a radical enhancement of OpenClaw's foundation.

### 1. Spatial Awareness Engine (Environment Brain)

- **What it does**: Continuously maps both digital and physical spaces — file systems, running processes, network topology, nearby devices (via ARP/Bonjour), and even geolocation.
- **How it works**: A unified event bus ingests file changes, process starts/stops, USB plugs, and network events. A lightweight graph database (Neo4j/LevelGraph) stores entities and relationships.
- **Superpower**: AI can answer _"Where am I?"_ and _"What devices are around me?"_ in real time.

### 2. Behavioral Habit Engine (Second Brain)

- **What it does**: Learns your interaction patterns — command acceptance, file operations, app usage, typing cadence, and feedback.
- **How it works**: Markov chains and sequential pattern mining (PrefixSpan) analyze event streams. Models are stored in the Data Bank and exposed via `predictNextAction()`.
- **Superpower**: AI anticipates your next move and adapts proactively.

### 3. Personal Data Bank (Sovereignty Vault)

- **What it does**: All user data is encrypted at rest (AES-256-GCM) with keys derived from password + hardware ID. A unified API enforces least‑privilege access.
- **How it works**: Built on SQLCipher or LMDB, with an immutable audit log and a proprietary export format.
- **Superpower**: You own your data — it's bound to MindCore's algorithms, making migration nearly impossible.

### 4. TimeMachine + Cloud Recycle Bin (Safety Shield)

- **What it does**: Automatically snapshots files before any AI‑initiated write operation. Supports one‑click rollback and encrypted cloud sync (WebDAV/S3).
- **How it works**: Intercepts file writes via OpenClaw's hooks, creates incremental snapshots, and stores them in the Data Bank.
- **Superpower**: No more fear of AI mistakes — instant undo, forever.

### 5. Cross‑Platform Unified Mind (Ecosystem Lock)

- **What it does**: End‑to‑end encrypted sync of behavioral models, knowledge indices, and emotional parameters across all your devices.
- **How it works**: Custom CRDT/version‑vector protocol; server stores only ciphertext. First‑sync uses key exchange.
- **Superpower**: One consistent AI personality on PC, phone, and tablet.

### 6. Emotional Computing (Heartbeat)

- **What it does**: Detects your emotional state from text, typing rhythm, and activity patterns.
- **How it works**: Quantized DistilBERT/LSTM models run locally. Response style (warm/calm/concise) adjusts dynamically.
- **Superpower**: AI becomes a companion that truly feels your mood.

### 7. Conversation Branching (Cognitive Threads)

- **What it does**: Git‑style branches for your chats — each branch has its own context and memory, with merge/switch/archive support.
- **How it works**: Extends OpenClaw's session model with a tree structure; data stored in the Data Bank.
- **Superpower**: Juggle multiple complex topics without context pollution.

### 8. User Knowledge Base (Long‑Term Exocortex)

- **What it does**: Automatically indexes your documents, notes, and browsing history into a local vector database.
- **How it works**: LanceDB/Chroma + all‑MiniLM‑L6‑v2 embeddings. Retrieval‑augmented generation during conversations.
- **Superpower**: AI remembers everything you've ever written — your true external brain.

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────┐
│                    Interaction Layer                 │
│  ┌─────────┐  ┌─────────┐  ┌─────────┐  ┌─────────┐ │
│  │   TUI   │  │   Web   │  │   App   │  │   CLI   │ │
│  └─────────┘  └─────────┘  └─────────┘  └─────────┘ │
├─────────────────────────────────────────────────────┤
│                    Core Engines                       │
│  ┌─────────┐  ┌─────────┐  ┌─────────┐  ┌─────────┐ │
│  │Spatial  │  │Behavior │  │Emotion  │  │Knowledge│ │
│  └─────────┘  └─────────┘  └─────────┘  └─────────┘ │
│  ┌─────────┐  ┌─────────┐  ┌─────────┐  ┌─────────┐ │
│  │TimeMach │  │  Sync   │  │Branch   │  │ DataBank│ │
│  └─────────┘  └─────────┘  └─────────┘  └─────────┘ │
├─────────────────────────────────────────────────────┤
│                    Infrastructure                     │
│  ┌─────────────────────────────────────────────────┐ │
│  │  Node.js Runtime · FS Watcher · Process Mgmt   │ │
│  │  Network Stack · Crypto · IPC                   │ │
│  └─────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────┘
```

---

## 🌐 Ecosystem Expansion

MindCore is designed to grow beyond the desktop.

### Mobile Companion

- **Remote control** via WebSocket (start tasks, view status).
- **Mobile sensing** (GPS, NFC, gyro) enriches PC context.
- **Data sharing**: photos, notes, clipboard sync.

### Home Group

- **Family root account** with multi‑user isolation and shared resources.
- **Smart home hub** (MQTT/BLE) for unified device control.
- **Shared calendars and knowledge bases** with fine‑grained permissions.

---

## 🛠️ Development Standards

- **Code**: TypeScript/JavaScript core; Rust/Go for performance‑critical engines (future).
- **Comments**: **All comments in English** — global collaboration ready.
- **Style**: ESLint + Prettier enforced.
- **Versioning**: Main → Develop → Feature branches. Independent from OpenClaw upstream.

---

## 📜 License & Credits

**MindCore** is a complete rewrite and enhancement of [OpenClaw](https://github.com/openclaw/openclaw), but maintained as an **independent project** with its own vision.

- **Builder**: [Steven Ru (茹梓阳)](https://github.com/RuZiyang)
- **Version**: 1.0.0-beta-20260316-1
- **License**: MIT

---

> _“The best way to predict the future is to build it — with memory, empathy, and absolute privacy.”_  
> — MindCore Team

[![Star History Chart](https://api.star-history.com/svg?repos=RuZiyang/MindCore&type=Date)](https://star-history.com/#RuZiyang/MindCore&Date)
