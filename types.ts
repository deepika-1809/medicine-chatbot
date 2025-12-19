
export interface SymptomRecord {
  id: string;
  timestamp: number;
  symptoms: string[];
  severity: 'Low' | 'Moderate' | 'High';
  possibleConditions: string[];
  advice: string;
}

export interface HealthMetric {
  time: string;
  value: number;
}

export interface ChatMessage {
  role: 'user' | 'model';
  text: string;
  sources?: { title: string; uri: string }[];
}

export enum AppView {
  DASHBOARD = 'DASHBOARD',
  CHAT = 'CHAT',
  LIVE_VOICE = 'LIVE_VOICE',
  SYMPTOMS = 'SYMPTOMS'
}
