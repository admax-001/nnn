export type VerificationStatus =
  | '已有可靠证据支持'
  | '已有权威来源证实'
  | '部分属实'
  | '证据不足'
  | '多方说法存在冲突'
  | '已被可靠证据否定'
  | '暂时无法判断';

export interface RumorInferenceItem {
  id: string;
  claim: string;
  basis: string;
  source: string;
  evidenceGap: string;
  alternatives: string;
  credibility: '较低' | '存疑' | '未证实';
}

export interface ThreePlusOneAnalysis {
  officialPolicy: {
    summary: string;
    points: string[];
    confirmedFacts: string[];
    openQuestions: string[];
  };
  commercialInterest: {
    summary: string;
    points: string[];
    factVsSpeculationNote: string;
  };
  publicJustice: {
    summary: string;
    points: string[];
    longTermImpact: string;
  };
  rumorInference: {
    notice: string;
    items: RumorInferenceItem[];
  };
}

export interface VerificationClaim {
  id: string;
  originalClaim: string;
  status: VerificationStatus;
  evidence: string;
  source: string;
  analysis: string;
  conclusion: string;
}

export type SubmissionMode = 'url' | 'video' | 'image' | 'document' | 'text';

export interface AnalysisStageState {
  key: string;
  label: string;
  status: 'pending' | 'active' | 'done' | 'error';
  detail?: string;
}

export interface AnalysisTaskRecord {
  id: string;
  createdAt: string;
  mode: SubmissionMode;
  inputPreview: string;
  status: 'running' | 'completed' | 'needs_backend' | 'failed';
  message?: string;
  serverAnalysisId?: number;
  stages: AnalysisStageState[];
  meta?: {
    fileName?: string;
    fileSize?: number;
    mimeType?: string;
    duration?: number;
    resolution?: string;
    frames?: string[];
    imageDataUrl?: string;
  };
}
