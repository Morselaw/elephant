export type SpaceKind = "personal" | "business" | "firm" | "client" | "matter";

export type EventKind = "capture" | "write" | "approve" | "reject" | "handoff";

export type ActorType = "owner" | "agent" | "system";

export type TrustTier = "T0" | "T1" | "T2" | "T3";

export type MemoryCategory =
  | "fact"
  | "decision"
  | "preference"
  | "episodic"
  | "handoff";

export type MemoryStatus =
  | "active"
  | "pending_review"
  | "rejected"
  | "superseded";

export interface Space {
  id: string;
  kind: SpaceKind;
  slug: string;
  wall: number;
  created_at: string;
}

export interface EventRecord {
  id: string;
  space_id: string;
  kind: EventKind;
  actor_type: ActorType;
  actor_ref: string;
  trust_tier: TrustTier;
  payload_json: string;
  source_quote: string | null;
  created_at: string;
}

export interface MemoryRecord {
  id: string;
  space_id: string;
  category: MemoryCategory;
  content: string;
  trust_tier: TrustTier;
  status: MemoryStatus;
  origin_event_id: string;
  valid_from: string;
  valid_to: string | null;
  recorded_at: string;
}

export interface PendingReviewItem extends MemoryRecord {
  space_slug: string;
  actor_type: ActorType;
  actor_ref: string;
  source_quote: string | null;
  target_path: string | null;
}

export interface HandoffPayload {
  summary: string;
  open_tasks: string[];
  next_files: string[];
  actor_ref: string;
  created_at: string;
}

export interface VaultFile {
  path: string;
  content: string;
  version: string;
}

export interface RecallItem {
  id: string;
  source: "memory" | "file";
  space_id: string;
  path?: string;
  category?: MemoryCategory;
  content: string;
  trust_tier: TrustTier;
  origin_event_id?: string;
  source_quote?: string | null;
  recorded_at?: string;
  rank: number;
}

export interface RememberInput {
  space: string;
  category: MemoryCategory;
  content: string;
  source_quote?: string;
  trust_tier?: TrustTier;
  actor_type?: ActorType;
  actor_ref?: string;
}

export interface RememberResult {
  id: string;
  event_id: string;
  space_id: string;
  status: MemoryStatus;
  trust_tier: TrustTier;
  quarantined?: boolean;
  quarantine_flags?: string[];
}

export interface WriteFileInput {
  space: string;
  path: string;
  content: string;
  mode?: "replace" | "append";
  expected_version?: string;
  actor_type?: ActorType;
  actor_ref?: string;
  trust_tier?: TrustTier;
  source_quote?: string;
}

export interface WriteFileResult {
  status: "written" | "pending_review";
  path: string;
  version?: string;
  memory_id?: string;
  event_id: string;
}

export interface HandoffInput {
  space: string;
  summary: string;
  open_tasks: string[];
  next_files: string[];
  actor_ref?: string;
}

export interface HandoffResult {
  id: string;
  event_id: string;
  space_id: string;
  created_at: string;
}

export interface StatusResult {
  space: Space;
  vault_version: string;
  pending_review_count: number;
  files: Array<{ path: string; version: string }>;
  active_memory_count: number;
  latest_handoff: HandoffPayload | null;
}

export interface CompiledVaultInput {
  space: Space;
  vault_version: string;
  files: Record<string, string>;
  playbooks: Array<{ path: string; content: string }>;
  active_memories: MemoryRecord[];
  latest_handoff: HandoffPayload | null;
}

export interface CompiledFile {
  /** Relative output path, e.g. "AGENTS.md", "USER.md", "MEMORY.md", "claude-session-start.json" */
  relativePath: string;
  content: string;
  /** Optional managed-block marker mode for non-destructive writes */
  managedMarkers?: {
    start: string;
    end: string;
  };
}

export interface InstallReport {
  adapterId: string;
  dryRun: boolean;
  installed: boolean;
  files: Array<{
    targetPath: string;
    action: "created" | "updated" | "unchanged" | "skipped";
  }>;
  notes: string[];
}

export interface ElephantAdapter {
  id: string;
  displayName: string;
  detect(): Promise<boolean>;
  compile(input: CompiledVaultInput): Promise<CompiledFile[]>;
  install(options: {
    dryRun: boolean;
    compiledFiles?: CompiledFile[];
    targetDir?: string;
    vaultDir?: string;
    spaceSlug?: string;
  }): Promise<InstallReport>;
}
