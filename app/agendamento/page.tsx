import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = { title: "Agendamento" };

export default function BookingPage() {
  redirect("/portal-paciente");
}
