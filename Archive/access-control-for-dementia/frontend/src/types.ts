export interface PatientData {
  [category: string]: {
    [key: string]: string | number;
  } | undefined;
} 