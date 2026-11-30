import { ScenarioId } from './economyConfig';
import { EvaluationResult } from './economyEngine';

const RECORDS_STORAGE_KEY = 'gangorra_records_v1';

export interface ScenarioRecord {
  grade: EvaluationResult['grade'];
  score: number;
  victory: boolean;
}

export type ScenarioRecordsMap = Partial<Record<ScenarioId, ScenarioRecord>>;

const GRADE_RANK: Record<EvaluationResult['grade'], number> = {
  S: 5,
  A: 4,
  B: 3,
  C: 2,
  D: 1,
};

export function loadScenarioRecords(): ScenarioRecordsMap {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(RECORDS_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as ScenarioRecordsMap;
  } catch {
    return {};
  }
}

export function saveScenarioRecord(
  scenarioId: ScenarioId,
  grade: EvaluationResult['grade'],
  score: number,
  victory: boolean
): ScenarioRecordsMap {
  const current = loadScenarioRecords();
  const prev = current[scenarioId];

  const isBetter =
    !prev ||
    (victory && !prev.victory) ||
    (victory === prev.victory &&
      (GRADE_RANK[grade] > GRADE_RANK[prev.grade] ||
        (GRADE_RANK[grade] === GRADE_RANK[prev.grade] && score > prev.score)));

  if (!isBetter) {
    return current;
  }

  const updated: ScenarioRecordsMap = {
    ...current,
    [scenarioId]: { grade, score, victory },
  };

  try {
    localStorage.setItem(RECORDS_STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // ignore storage errors
  }

  return updated;
}
