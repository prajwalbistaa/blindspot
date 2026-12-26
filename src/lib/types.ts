export type VisionFilterMode =
  | "normal"
  | "protanopia"
  | "deuteranopia"
  | "tritanopia"
  | "achromatopsia"
  | "low-vision";

export type PersonaId = "maya" | "arjun" | "elena";

export type AuditGoal = "signup" | "navigate" | "audit";

export type Severity = "critical" | "serious" | "moderate";

export type IssueCategory =
  | "screen-reader"
  | "contrast"
  | "keyboard"
  | "structure"
  | "zoom";

export interface A11yIssue {
  id: string;
  ruleId: string;
  wcagRef: string;
  severity: Severity;
  category: IssueCategory;
  title: string;
  description: string;
  selector: string;
  elementSnippet: string;
  impactSummary: string;
  fixSummary: string;
  contrastBefore?: number;
  contrastAfter?: number;
  fgColor?: string;
  bgColor?: string;
  autoFixed: boolean;
}

export interface AccessibilityNode {
  index: number;
  tag: string;
  role: string;
  name: string;
  selector: string;
  isFocusable: boolean;
  tabIndex: number;
  hasVisibleFocus: boolean;
  contrastRatio?: number;
  issues: string[];
  textSample: string;
}

export interface PersonaStep {
  stepNumber: number;
  action: string;
  targetSelector: string;
  targetLabel: string;
  outcome: "ok" | "friction" | "blocked";
  speechOrObservation: string;
  detail: string;
}

export interface PersonaReport {
  id: PersonaId;
  name: string;
  role: string;
  disabilityProfile: string;
  goal: string;
  status: "completed" | "degraded" | "blocked";
  completionRate: number;
  steps: PersonaStep[];
  blockers: string[];
  summary: string;
}

export interface AuditStats {
  imagesTotal: number;
  imagesMissingAlt: number;
  inputsTotal: number;
  inputsUnlabeled: number;
  interactiveTotal: number;
  nonSemanticInteractive: number;
  lowContrastCount: number;
  focusTrapCount: number;
  missingLandmarks: number;
  headingSkips: number;
  hasSkipLink: boolean;
  zoomLocked: boolean;
  missingLang: boolean;
}

export interface AuditSnapshot {
  score: number;
  grade: "A" | "B" | "C" | "D" | "F";
  issueCounts: {
    critical: number;
    serious: number;
    moderate: number;
    total: number;
  };
  stats: AuditStats;
  issues: A11yIssue[];
  focusOrder: AccessibilityNode[];
  personaReports: PersonaReport[];
}

export interface PatchArtifact {
  id: string;
  issueId: string;
  selector: string;
  kind: "attribute" | "element" | "css" | "semantic";
  description: string;
  beforeSnippet: string;
  afterSnippet: string;
}

export type TraceEventKind =
  | "step_start"
  | "tool_call"
  | "tool_result"
  | "persona_event"
  | "patch_applied"
  | "verification_loop"
  | "final_result"
  | "error";

export interface AgentTraceEvent {
  id: string;
  timestamp: string;
  kind: TraceEventKind;
  phase: string;
  title: string;
  detail: string;
  toolName?: string;
  status?: "running" | "success" | "warn" | "error";
  meta?: Record<string, string | number | boolean>;
  result?: BlindSpotResult;
}

export interface LlmConfig {
  provider: "auto" | "openai" | "gemini" | "none";
  apiKey?: string;
  model?: string;
}

export interface AgentRunInput {
  mode: "preset" | "url" | "html";
  presetId?: string;
  url?: string;
  html?: string;
  goal: AuditGoal;
  llmConfig?: LlmConfig;
}

export interface BlindSpotResult {
  targetLabel: string;
  targetUrl?: string;
  pageTitle: string;
  goal: AuditGoal;
  llmEnhanced: boolean;
  llmProvider: string;
  executiveSummary: string;
  durationMs: number;
  iterations: number;
  originalHtml: string;
  patchedHtml: string;
  previewOriginalHtml: string;
  previewPatchedHtml: string;
  before: AuditSnapshot;
  after: AuditSnapshot;
  patches: PatchArtifact[];
  unifiedDiff: string;
  dropInCss: string;
  dropInScript: string;
  markdownReport: string;
  prDescription: string;
  traceLog: AgentTraceEvent[];
}
