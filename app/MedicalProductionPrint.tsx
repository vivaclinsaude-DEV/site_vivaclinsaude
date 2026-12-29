import { defaultClinicDetails, type ClinicDetails } from "./clinic-details";
import { PrintableClinicMark } from "./PrintableClinicMark";
import type { MedicalProductionSource } from "./medical-production-report";

export type MedicalProductionPrintRow = MedicalProductionSource & {
  transferAmount: number;
};

type ProfessionalIdentity = { name: string; council: string; registration: string; cpf: string };

export function MedicalProductionPrint({ rows, professionals, period, issuedOn, money, clinic = defaultClinicDetails }: {
  clinic?: ClinicDetails;
  rows: MedicalProductionPrintRow[];
  professionals: ReadonlyMap<string, ProfessionalIdentity>;
  period: { startDate: string; endDate: string };
  issuedOn: string;
  money: (value: number) => string;
}) {
  const formatDate = (date: string) => date ? date.split("-").reverse().join("/") : "—";
  const grouped = new Map<string, MedicalProductionPrintRow[]>();
  for (const row of rows) {
    const appointments = grouped.get(row.professional);
    if (appointments) appointments.push(row);
    else grouped.set(row.professional, [row]);
  }
  return <article className="medical-production-print">
    {Array.from(grouped, ([name, appointments]) => {
      const professional = professionals.get(name);
      const cpf = professional?.cpf?.replace(/\D/g, "") || "";
      const formattedCpf = cpf.length === 11
        ? cpf.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, "$1.$2.$3-$4")
        : "Não informado";
      const totalPatients = new Set(appointments.map(row => row.patientRecord || row.patient)).size;
      const totalCents = appointments.reduce((total, row) => total + Math.round(row.transferAmount * 100), 0);
      return <section className="medical-production-print-group" key={name}>
        <header>
          <p className="medical-production-print-period">Período: {formatDate(period.startDate)} a {formatDate(period.endDate)}</p>
          <div className="medical-production-print-brand"><PrintableClinicMark /></div>
          <h1>RELATÓRIO DE PRODUÇÃO MÉDICA</h1>
          <div className="medical-production-print-professional">
            <strong>MÉDICO: {name.toLocaleUpperCase("pt-BR")}</strong>
            <span>{professional?.council || "CRM"}: {professional?.registration || "Não informado"}</span>
            <span>CPF: {formattedCpf}</span>
          </div>
        </header>
        <table>
          <thead><tr><th>REGISTRO</th><th>PACIENTE</th><th>CONVÊNIO</th><th>PROCEDIMENTO</th><th>QTD</th><th>Valor de Repasse</th></tr></thead>
          <tbody>{appointments.map((row, index) => <tr key={index}>
            <td>{row.patientRecord || "—"}</td>
            <td>{row.patient}</td>
            <td>{row.plan}</td>
            <td>{[row.consultationType, row.specialty].filter(Boolean).join(" — ")}</td>
            <td>1</td>
            <td>{money(row.transferAmount)}</td>
          </tr>)}</tbody>
        </table>
        <div className="medical-production-print-totals">
          <span>TOTAL PACIENTES <i aria-hidden="true" /> <strong>{totalPatients}</strong></span>
          <span>VALOR TOTAL <i aria-hidden="true" /> <strong>{money(totalCents / 100)}</strong></span>
        </div>
        <footer>
          <div className="medical-production-print-signature">
            <span>Emitido {clinic.city ? `em ${clinic.city}, ` : ""}{issuedOn}</span>
            <span>MÉDICO CARIMBO/ASSINATURA</span>
          </div>
          <address>
            <span>{clinic.legalName || clinic.name}</span>
            {clinic.cnpj && <><br />CNPJ: {clinic.cnpj}</>}
            {(clinic.address || clinic.postalCode) && <><br />{[clinic.address, clinic.postalCode && `CEP ${clinic.postalCode}`].filter(Boolean).join(" • ")}</>}
            {clinic.phone && <><br />Telefone: {clinic.phone}</>}
            {clinic.email && <><br />E-mail: {clinic.email}</>}
          </address>
        </footer>
      </section>;
    })}
  </article>;
}
