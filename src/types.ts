export type Recommended = 0 | 1;

export type ReviewerSegment = 
  | 'fit_and_sizing' 
  | 'material_and_quality' 
  | 'style_and_appearance' 
  | 'overall_wearability_and_value';

export interface ReviewRow {
  id: string;
  text: string;
}

export interface AnalysisResult {
  id: string;
  recommended: Recommended;
  reviewer_segment: ReviewerSegment;
}

export interface TrainingExample {
  id: string;
  text: string;
  recommended: Recommended;
  reviewer_segment: ReviewerSegment;
}

export interface ProcessingState {
  total: number;
  processed: number;
  results: AnalysisResult[];
  isProcessing: boolean;
  error: string | null;
  trainingExamples: TrainingExample[];
}
