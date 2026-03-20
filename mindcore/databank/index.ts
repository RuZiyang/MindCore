/**
 * MindCore DataBank - Public API
 * Feature 9: Personal Data Bank - Data Sovereignty Foundation
 *
 * This is the main entry point for the DataBank module.
 * All other MindCore features use this module for encrypted data storage.
 *
 * @example
 * ```typescript
 * import { DataBank } from './mindcore/databank/index.js';
 *
 * const bank = await DataBank.open({ password: 'secure-password' });
 * await bank.put('spatial', 'location', { room: 'office', floor: 2 });
 * const location = await bank.get('spatial', 'location');
 * await bank.close();
 * ```
 */

// Export main class
export { DataBank } from "./store.js";

// Export types
export type {
  DataBankModule,
  DataBankOptions,
  DataBankExport,
  EncryptedBundle,
  AuditEntry,
  AuditQuery,
  ModulePermissions,
  IDataBank,
  CryptoConfig,
  EncryptedRecord,
} from "./types.js";

// Export crypto utilities for advanced use cases
export {
  encrypt,
  decrypt,
  verifyPassword,
  generateId,
  hashData,
  getMachineFingerprint,
  CURRENT_CRYPTO_VERSION,
} from "./crypto.js";

// Version info
export const DATABANK_VERSION = "1.0.0";
