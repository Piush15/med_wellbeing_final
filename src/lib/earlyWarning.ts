import {
  DemoFollowUp,
  EarlyWarningExport,
} from '../types';
import predictionUrl from '../../ml/artifacts/synthetic_student_risk_predictions.json?url';

const followUpStorageKey = 'wellbeing_v1_demo_follow_ups';

export async function loadSyntheticPredictionExport(): Promise<EarlyWarningExport> {
  const response = await fetch(predictionUrl);
  if (!response.ok) {
    throw new Error(`Could not load the synthetic prediction export (${response.status}).`);
  }
  const data: unknown = await response.json();
  if (
    !data ||
    typeof data !== 'object' ||
    !('predictions' in data) ||
    !Array.isArray(data.predictions) ||
    !('data_notice' in data) ||
    typeof data.data_notice !== 'string' ||
    !('model_version' in data) ||
    typeof data.model_version !== 'string'
  ) {
    throw new Error('The synthetic prediction JSON does not match the expected export structure.');
  }
  return data as EarlyWarningExport;
}

export function getDemoFollowUps(): DemoFollowUp[] {
  try {
    const stored = localStorage.getItem(followUpStorageKey);
    return stored ? (JSON.parse(stored) as DemoFollowUp[]) : [];
  } catch {
    return [];
  }
}

export function createDemoFollowUp(
  studentId: string,
  advisor: string,
  selectedAction: string
): DemoFollowUp {
  const record: DemoFollowUp = {
    id: `FU-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    studentId,
    advisor,
    date: new Date().toISOString(),
    status: 'Open',
    selectedAction,
  };
  const records = [record, ...getDemoFollowUps()];
  localStorage.setItem(followUpStorageKey, JSON.stringify(records));
  return record;
}
