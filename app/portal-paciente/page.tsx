import type { Metadata } from "next";
import { PatientPortal } from "./PatientPortal";

export const metadata: Metadata = { title: "Portal do Paciente | Vivaclin Saúde" };

export default function PatientPortalPage() {
  return <PatientPortal />;
}
