import {
  readMedicalRecordEntry,
  type MedicalRecordAppointmentIdentity,
} from "./medical-record-storage";
import {
  medicalRecordHasContent,
  normalizeMedicalRecordValue,
} from "./medical-record-rich-text";

export function resolveMedicalRecordForFinalization(
  savedMedicalNotes: Record<string, string>,
  medicalNoteDrafts: Record<string, string>,
  appointment: MedicalRecordAppointmentIdentity,
) {
  const savedEvolution = normalizeMedicalRecordValue(
    readMedicalRecordEntry(savedMedicalNotes, appointment) || "",
  );
  const draftEvolution = readMedicalRecordEntry(medicalNoteDrafts, appointment);
  const evolution = normalizeMedicalRecordValue(draftEvolution ?? savedEvolution);

  return {
    evolution,
    hasContent: medicalRecordHasContent(evolution),
    hasUnsavedChanges: evolution !== savedEvolution,
  };
}
