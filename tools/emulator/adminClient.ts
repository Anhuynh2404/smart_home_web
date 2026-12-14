import { createRequire } from 'node:module';
import * as path from 'node:path';

export interface AdminDataSnapshot {
  exists(): boolean;
  val(): unknown;
}

export interface AdminReference {
  get(): Promise<AdminDataSnapshot>;
  set(value: unknown): Promise<void>;
  update(value: Record<string, unknown>): Promise<void>;
  remove(): Promise<void>;
  child(subPath: string): AdminReference;
  on(eventType: string, callback: (snap: AdminDataSnapshot) => void): void;
  off(eventType: string, callback: (snap: AdminDataSnapshot) => void): void;
}

export interface AdminDatabase {
  ref(dbPath?: string): AdminReference;
}

export interface AdminAuth {
  deleteUser(uid: string): Promise<void>;
  getUserByEmail(email: string): Promise<{ uid: string }>;
  createUser(props: Record<string, unknown>): Promise<{ uid: string }>;
  setCustomUserClaims(uid: string, claims: Record<string, unknown>): Promise<void>;
}

export interface AdminNamespace {
  apps: unknown[];
  initializeApp(options: { projectId: string; databaseURL: string }): unknown;
  auth(): AdminAuth;
  database(): AdminDatabase;
}

const functionsPkgPath = path.resolve(process.cwd(), 'functions', 'package.json');
const req = createRequire(functionsPkgPath);
const admin = req('firebase-admin') as AdminNamespace;

export { admin };
