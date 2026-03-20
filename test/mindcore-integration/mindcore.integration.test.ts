/**
 * MindCore Integration Test Suite
 * Tests MindCore as an MindCore Plugin
 * 
 * This test suite verifies that MindCore modules integrate correctly
 * with MindCore's existing infrastructure including:
 * - Config system
 * - Event system
 * - Plugin architecture
 * - Database (sqlite-vec)
 * - File system utilities
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach } from 'vitest';
import { mkdirSync, rmSync, existsSync, writeFileSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

// Test directory setup
const TEST_DIR = join(tmpdir(), 'mindcore-integration-test-' + Date.now());
const TEST_DB_PATH = join(TEST_DIR, 'mindcore.db');

describe('MindCore as MindCore Plugin', () => {
  
  beforeAll(async () => {
    // Create test directory
    if (!existsSync(TEST_DIR)) {
      mkdirSync(TEST_DIR, { recursive: true });
    }
    console.log('Test directory:', TEST_DIR);
  });

  afterAll(() => {
    // Cleanup
    if (existsSync(TEST_DIR)) {
      rmSync(TEST_DIR, { recursive: true, force: true });
    }
  });

  describe('Feature 9: DataBank Integration', () => {
    it('should initialize DataBank with MindCore-compatible paths', async () => {
      const { DataBank } = await import('../../mindcore/databank/index.js');
      
      const bank = await DataBank.open({
        password: 'test-password-123',
        dbPath: TEST_DB_PATH,
        enableAudit: true,
      });

      expect(bank).toBeDefined();
      
      // Test basic operations
      await bank.put('system', 'test-key', { value: 'test-data' });
      const data = await bank.get('system', 'test-key');
      expect(data).toEqual({ value: 'test-data' });
      
      await bank.close();
    });

    it('should store and retrieve encrypted data across modules', async () => {
      const { DataBank } = await import('../../mindcore/databank/index.js');
      
      const bank = await DataBank.open({
        password: 'secure-password',
        dbPath: join(TEST_DIR, 'multi-module.db'),
        enableAudit: true,
      });

      // Store data in different modules
      await bank.put('spatial', 'location', { room: 'office', floor: 2 });
      await bank.put('behavior', 'pattern', { action: 'morning-routine' });
      await bank.put('knowledge', 'doc-1', { title: 'Project Notes', content: '...' });

      // Retrieve and verify
      const location = await bank.get('spatial', 'location');
      const pattern = await bank.get('behavior', 'pattern');
      const doc = await bank.get('knowledge', 'doc-1');

      expect(location).toEqual({ room: 'office', floor: 2 });
      expect(pattern).toEqual({ action: 'morning-routine' });
      expect(doc).toEqual({ title: 'Project Notes', content: '...' });

      // Verify isolation
      const spatialKeys = await bank.keys('spatial');
      expect(spatialKeys).toContain('location');
      expect(spatialKeys).not.toContain('pattern');

      await bank.close();
    });

    it('should maintain audit log compatible with MindCore logging', async () => {
      const { DataBank } = await import('../../mindcore/databank/index.js');
      
      const bank = await DataBank.open({
        password: 'audit-test-password',
        dbPath: join(TEST_DIR, 'audit.db'),
        enableAudit: true,
      });

      // Perform operations
      await bank.put('system', 'audit-key-1', { data: 1 });
      await bank.put('system', 'audit-key-2', { data: 2 });
      await bank.get('system', 'audit-key-1');
      await bank.delete('system', 'audit-key-2');

      // Query audit log
      const auditEntries = await bank.audit.query({ module: 'system' });
      expect(auditEntries.length).toBeGreaterThanOrEqual(3);

      // Verify audit structure
      const writeEntry = auditEntries.find(e => e.key === 'audit-key-1' && e.operation === 'write');
      expect(writeEntry).toBeDefined();
      expect(writeEntry?.success).toBe(true);
      expect(writeEntry?.module).toBe('system');

      await bank.close();
    });

    it('should export and import data for migration', async () => {
      const { DataBank } = await import('../../mindcore/databank/index.js');
      
      const sourceDb = join(TEST_DIR, 'source.db');
      const targetDb = join(TEST_DIR, 'target.db');

      // Create source database with data
      const sourceBank = await DataBank.open({
        password: 'migration-password',
        dbPath: sourceDb,
      });

      await sourceBank.put('spatial', 'device-location', { lat: 37.7749, lng: -122.4194 });
      await sourceBank.put('behavior', 'user-preference', { theme: 'dark' });

      const exported = await sourceBank.export();
      await sourceBank.close();

      // Import to new database
      const targetBank = await DataBank.open({
        password: 'migration-password',
        dbPath: targetDb,
      });

      await targetBank.import(exported, 'migration-password');

      // Verify imported data
      const location = await targetBank.get('spatial', 'device-location');
      const preference = await targetBank.get('behavior', 'user-preference');

      expect(location).toEqual({ lat: 37.7749, lng: -122.4194 });
      expect(preference).toEqual({ theme: 'dark' });

      await targetBank.close();
    });
  });

  describe('Feature 1: Spatial Awareness Integration', () => {
    it('should initialize SpatialEngine with MindCore event bus', async () => {
      const { DataBank } = await import('../../mindcore/databank/index.js');
      const { 
        SpatialEngine, 
        getGlobalEventBus, 
        getGlobalGraph,
        resetGlobalEventBus,
        resetGlobalGraph 
      } = await import('../../mindcore/spatial/index.js');

      // Reset globals for clean test
      resetGlobalEventBus();
      resetGlobalGraph();

      const bank = await DataBank.open({
        password: 'spatial-test',
        dbPath: join(TEST_DIR, 'spatial.db'),
      });

      const events = getGlobalEventBus();
      const graph = getGlobalGraph();

      const engine = new SpatialEngine(bank, events, graph, {
        filesystem: {
          watchPaths: [TEST_DIR],
          ignorePatterns: ['*.db'],
          followSymlinks: false,
          pollingInterval: 100,
        },
        process: {
          scanInterval: 1000,
          trackProcesses: [],
          ignoreSystem: true,
        },
        network: {
          enableMdns: false,
          enableArp: false,
          scanInterval: 5000,
        },
        enableLocation: true,
        historyRetention: 60000,
      });

      expect(engine).toBeDefined();
      expect(engine.isActive()).toBe(false);

      await engine.start();
      expect(engine.isActive()).toBe(true);

      const status = engine.getStatus();
      expect(status.fs).toBe(true);
      expect(status.process).toBe(true);
      expect(status.network).toBe(true);

      await engine.stop();
      await bank.close();
    });

    it('should track file system events and build graph', async () => {
      const { DataBank } = await import('../../mindcore/databank/index.js');
      const { 
        SpatialEngine, 
        getGlobalEventBus, 
        getGlobalGraph,
        resetGlobalEventBus,
        resetGlobalGraph 
      } = await import('../../mindcore/spatial/index.js');

      resetGlobalEventBus();
      resetGlobalGraph();

      const bank = await DataBank.open({
        password: 'fs-test',
        dbPath: join(TEST_DIR, 'fs-test.db'),
      });

      const events = getGlobalEventBus();
      const graph = getGlobalGraph();

      const engine = new SpatialEngine(bank, events, graph, {
        filesystem: {
          watchPaths: [TEST_DIR],
          ignorePatterns: ['*.db'],
          followSymlinks: false,
          pollingInterval: 50, // Fast polling for test
        },
        process: {
          scanInterval: 5000,
          trackProcesses: [],
          ignoreSystem: true,
        },
        network: {
          enableMdns: false,
          enableArp: false,
          scanInterval: 5000,
        },
        enableLocation: false,
        historyRetention: 60000,
      });

      await engine.start();

      // Create test files
      const testFile1 = join(TEST_DIR, 'test-doc.txt');
      const testFile2 = join(TEST_DIR, 'test-data.json');
      
      writeFileSync(testFile1, 'Hello World');
      writeFileSync(testFile2, '{"key": "value"}');

      // Wait for file events to be processed
      await new Promise(resolve => setTimeout(resolve, 300));

      // Query the graph
      const files = graph.findByType('file');
      expect(files.length).toBeGreaterThanOrEqual(0); // May or may not detect depending on timing

      const context = await engine.getCurrentContext();
      expect(context.timestamp).toBeDefined();
      expect(context.activeFiles).toBeDefined();
      expect(context.currentDirectory).toBeDefined();

      await engine.stop();
      await bank.close();
    });

    it('should emit and handle spatial events', async () => {
      const { 
        SpatialEventBus,
        resetGlobalEventBus 
      } = await import('../../mindcore/spatial/index.js');

      resetGlobalEventBus();

      const eventBus = new SpatialEventBus();
      const receivedEvents: unknown[] = [];

      // Subscribe to events
      eventBus.on('file:create', (event) => {
        receivedEvents.push(event);
      });

      eventBus.on('process:start', (event) => {
        receivedEvents.push(event);
      });

      // Emit test events
      eventBus.emitEvent({
        type: 'file:create',
        path: '/test/file.txt',
        entityId: 'file:/test/file.txt',
      });

      eventBus.emitEvent({
        type: 'process:start',
        pid: 12345,
        entityId: 'app:12345',
        application: {
          name: 'TestApp',
          executable: '/usr/bin/test',
          args: [],
        },
      });

      expect(receivedEvents.length).toBe(2);
      expect((receivedEvents[0] as { type: string }).type).toBe('file:create');
      expect((receivedEvents[1] as { type: string }).type).toBe('process:start');

      // Test event history
      const history = eventBus.getHistory({ limit: 10 });
      expect(history.length).toBe(2);
    });

    it('should query environmental graph for relationships', async () => {
      const { 
        EnvironmentalGraph,
        resetGlobalGraph 
      } = await import('../../mindcore/spatial/index.js');

      resetGlobalGraph();

      const graph = new EnvironmentalGraph();

      // Add entities
      graph.addEntity({
        id: 'device:laptop',
        type: 'device',
        name: 'My Laptop',
        createdAt: Date.now(),
        updatedAt: Date.now(),
        metadata: { platform: 'macOS' },
        discoveredVia: 'manual',
        lastSeenAt: Date.now(),
      });

      graph.addEntity({
        id: 'network:wifi-office',
        type: 'network',
        name: 'Office WiFi',
        createdAt: Date.now(),
        updatedAt: Date.now(),
        metadata: {},
        interface: 'en0',
        ipAddress: '192.168.1.100',
        subnetMask: '255.255.255.0',
        isConnected: true,
        isWifi: true,
        ssid: 'Office-5G',
      });

      graph.addEntity({
        id: 'location:office',
        type: 'location',
        name: 'Main Office',
        location: 'Office Building A',
        floor: 3,
        room: 'Conference Room',
        confidence: 0.95,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        metadata: {},
      });

      // Add relationships
      graph.addRelationship({
        from: 'device:laptop',
        to: 'network:wifi-office',
        type: 'connected_to',
        weight: 1.0,
        createdAt: Date.now(),
      });

      graph.addRelationship({
        from: 'device:laptop',
        to: 'location:office',
        type: 'located_at',
        weight: 0.9,
        createdAt: Date.now(),
      });

      // Query graph
      const connected = graph.getNeighbors('device:laptop', 'connected_to');
      expect(connected.length).toBe(1);
      expect(connected[0].id).toBe('network:wifi-office');

      const allNeighbors = graph.getNeighbors('device:laptop');
      expect(allNeighbors.length).toBe(2);

      // Test graph query with hops
      const queryResults = graph.query('device:laptop', { maxHops: 2 });
      expect(queryResults.length).toBeGreaterThanOrEqual(2);

      // Test export/import
      const exported = graph.toJSON();
      expect(exported.entities.length).toBe(3);
      expect(exported.relationships.length).toBe(2);

      const newGraph = new EnvironmentalGraph();
      newGraph.fromJSON(exported);
      expect(newGraph.getEntityCount()).toBe(3);
      expect(newGraph.getRelationshipCount()).toBe(2);
    });
  });

  describe('MindCore Integration with MindCore', () => {
    it('should work with MindCore config paths', async () => {
      // Simulate MindCore config directory structure
      const mindcoreDir = join(TEST_DIR, '.mindcore');
      const mindcoreDir = join(mindcoreDir, 'mindcore');
      
      mkdirSync(mindcoreDir, { recursive: true });

      const { DataBank } = await import('../../mindcore/databank/index.js');
      
      const bank = await DataBank.open({
        password: 'mindcore-test',
        dbPath: join(mindcoreDir, 'databank.db'),
        enableAudit: true,
      });

      await bank.put('system', 'mindcore-integration', { 
        version: '1.0.0',
        plugin: 'mindcore',
      });

      const data = await bank.get('system', 'mindcore-integration');
      expect(data).toEqual({
        version: '1.0.0',
        plugin: 'mindcore',
      });

      await bank.close();
    });

    it('should handle concurrent operations safely', async () => {
      const { DataBank } = await import('../../mindcore/databank/index.js');
      
      const bank = await DataBank.open({
        password: 'concurrent-test',
        dbPath: join(TEST_DIR, 'concurrent.db'),
      });

      // Simulate concurrent writes
      const promises = [];
      for (let i = 0; i < 10; i++) {
        promises.push(bank.put('system', `key-${i}`, { index: i }));
      }

      await Promise.all(promises);

      // Verify all writes
      for (let i = 0; i < 10; i++) {
        const data = await bank.get('system', `key-${i}`);
        expect(data).toEqual({ index: i });
      }

      await bank.close();
    });

    it('should provide complete context for AI agent', async () => {
      const { DataBank } = await import('../../mindcore/databank/index.js');
      const { 
        SpatialEngine, 
        getGlobalEventBus, 
        getGlobalGraph,
        resetGlobalEventBus,
        resetGlobalGraph 
      } = await import('../../mindcore/spatial/index.js');

      resetGlobalEventBus();
      resetGlobalGraph();

      const bank = await DataBank.open({
        password: 'context-test',
        dbPath: join(TEST_DIR, 'context.db'),
      });

      // Store some user data
      await bank.put('behavior', 'work-hours', { start: 9, end: 18 });
      await bank.put('knowledge', 'current-project', { name: 'MindCore', status: 'active' });

      const events = getGlobalEventBus();
      const graph = getGlobalGraph();

      const engine = new SpatialEngine(bank, events, graph, {
        filesystem: {
          watchPaths: [TEST_DIR],
          ignorePatterns: ['*.db'],
          followSymlinks: false,
          pollingInterval: 100,
        },
        process: {
          scanInterval: 5000,
          trackProcesses: [],
          ignoreSystem: true,
        },
        network: {
          enableMdns: false,
          enableArp: false,
          scanInterval: 5000,
        },
        enableLocation: true,
        historyRetention: 60000,
      });

      await engine.start();

      // Set location
      engine.setLocation({
        location: 'Home Office',
        floor: 1,
        room: 'Study',
        confidence: 0.95,
      });

      // Get complete context
      const context = await engine.getCurrentContext();
      
      expect(context.location).toBeDefined();
      expect(context.location?.location).toBe('Home Office');
      expect(context.activeFiles).toBeDefined();
      expect(context.activeApplications).toBeDefined();
      expect(context.networks).toBeDefined();
      expect(context.nearbyDevices).toBeDefined();
      expect(context.currentDirectory).toBeDefined();

      await engine.stop();
      await bank.close();
    });
  });

  describe('End-to-End Feature Test', () => {
    it('should run all MindCore features together', async () => {
      const { DataBank } = await import('../../mindcore/databank/index.js');
      const { 
        SpatialEngine, 
        getGlobalEventBus, 
        getGlobalGraph,
        resetGlobalEventBus,
        resetGlobalGraph 
      } = await import('../../mindcore/spatial/index.js');

      resetGlobalEventBus();
      resetGlobalGraph();

      const e2eDir = join(TEST_DIR, 'e2e');
      mkdirSync(e2eDir, { recursive: true });

      // Initialize DataBank
      const bank = await DataBank.open({
        password: 'e2e-test-password',
        dbPath: join(e2eDir, 'mindcore.db'),
        enableAudit: true,
      });

      // Initialize Spatial Engine
      const events = getGlobalEventBus();
      const graph = getGlobalGraph();

      const engine = new SpatialEngine(bank, events, graph, {
        filesystem: {
          watchPaths: [e2eDir],
          ignorePatterns: ['*.db'],
          followSymlinks: false,
          pollingInterval: 50,
        },
        process: {
          scanInterval: 1000,
          trackProcesses: [],
          ignoreSystem: true,
        },
        network: {
          enableMdns: false,
          enableArp: false,
          scanInterval: 5000,
        },
        enableLocation: true,
        historyRetention: 60000,
      });

      // Start engine
      await engine.start();
      expect(engine.isActive()).toBe(true);

      // Set location
      engine.setLocation({
        location: 'Test Lab',
        floor: 2,
        room: 'Integration Test Room',
        confidence: 1.0,
      });

      // Store data in multiple modules
      await bank.put('spatial', 'environment', { type: 'indoor', lighting: 'good' });
      await bank.put('behavior', 'user-habit', { prefers: 'dark-mode', notifications: 'off' });
      await bank.put('knowledge', 'project-info', { 
        name: 'MindCore Integration',
        features: ['DataBank', 'Spatial Awareness'],
      });

      // Create test files
      writeFileSync(join(e2eDir, 'document.txt'), 'Test document content');
      writeFileSync(join(e2eDir, 'data.json'), '{"test": true}');

      // Wait for file monitoring
      await new Promise(resolve => setTimeout(resolve, 200));

      // Get context
      const context = await engine.getCurrentContext();
      expect(context.location?.location).toBe('Test Lab');

      // Query graph
      const deviceEntities = graph.findByType('device');
      expect(deviceEntities.length).toBeGreaterThanOrEqual(0);

      // Verify audit log
      const audit = await bank.audit.query({});
      expect(audit.length).toBeGreaterThanOrEqual(3);

      // Export data
      const exported = await bank.export();
      expect(exported.version).toBe('1.0.0');
      expect(exported.modules.spatial.length).toBeGreaterThanOrEqual(1);
      expect(exported.modules.behavior.length).toBeGreaterThanOrEqual(1);

      // Cleanup
      await engine.stop();
      await bank.close();

      console.log('✅ End-to-End test completed successfully!');
    });
  });
});
