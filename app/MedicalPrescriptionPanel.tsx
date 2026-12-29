"use client";

import { useState } from "react";
import { PrintableClinicMark } from "./PrintableClinicMark";
import {
  type MedicalPrescriptionDraft,
  type MedicalPrescriptionItem,
  type MedicalPrescriptionRecord,
  normalizePrescriptionItem,
  normalizePrescriptionDate,
  prescriptionItemIsComplete,
} from "./medical-prescription";

const emptyItem = (): MedicalPrescriptionItem => ({
  id: crypto.randomUUID(),
  medication: "",
  presentation: "",
  route: "Via oral",
  frequency: "",
  duration: "",
  quantity: "",
  instructions: "",
});

const formatPrescriptionDate = (record: MedicalPrescriptionRecord) => {
  const date = normalizePrescriptionDate(record.prescriptionDate, new Date(record.createdAt));
  return new Date(`${date}T12:00:00-03:00`).toLocaleDateString("pt-BR");
};

const formatPrescriptionPrintDate = (record: MedicalPrescriptionRecord) => formatPrescriptionDate(record);

export function MedicalPrescriptionPanel({
  canCreate,
  records,
  historyRecords,
  patientAddress,
  specialties,
  onRegisterSpecialty,
  onRemoveSpecialty,
  onSave,
  onPrint,
  onFeedback,
}: {
  canCreate: boolean;
  records: MedicalPrescriptionRecord[];
  historyRecords?: MedicalPrescriptionRecord[];
  patientAddress: string;
  specialties: string[];
  onRegisterSpecialty: (specialty: string) => Promise<boolean>;
  onRemoveSpecialty: (specialty: string) => Promise<boolean>;
  onSave: (draft: MedicalPrescriptionDraft) => Promise<boolean>;
  onPrint: (record: MedicalPrescriptionRecord, options?: { hideDate?: boolean }) => void;
  onFeedback: (message: string) => void;
}) {
  const [draftItem, setDraftItem] = useState<MedicalPrescriptionItem>(emptyItem);
  const [items, setItems] = useState<MedicalPrescriptionItem[]>([]);
  const [generalInstructions, setGeneralInstructions] = useState("");
  const [prescriptionCategory, setPrescriptionCategory] = useState<MedicalPrescriptionDraft["prescriptionCategory"]>("Comum");
  const [prescriptionDate, setPrescriptionDate] = useState(() => normalizePrescriptionDate(""));
  const [selectedSpecialty, setSelectedSpecialty] = useState("");
  const [newSpecialty, setNewSpecialty] = useState("");
  const [specialtyBusy, setSpecialtyBusy] = useState(false);
  const [selectedPrescriptionIds, setSelectedPrescriptionIds] = useState<string[]>([]);
  const [selectedMedicationKeys, setSelectedMedicationKeys] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const availableRecords = Array.from(
    new Map((historyRecords || records).map(record => [record.id, record])).values()
  );

  const validSpecialty = specialties.includes(selectedSpecialty) ? selectedSpecialty : specialties[0] || "";
  if (selectedSpecialty !== validSpecialty) setSelectedSpecialty(validSpecialty);

  const registerSpecialty = async () => {
    const specialty = newSpecialty.replace(/\s+/g, " ").trim();
    if (!specialty) return onFeedback("Informe a especialidade antes de cadastrá-la.");
    setSpecialtyBusy(true);
    try {
      if (await onRegisterSpecialty(specialty)) {
        setSelectedSpecialty(specialty);
        setNewSpecialty("");
      }
    } finally {
      setSpecialtyBusy(false);
    }
  };

  const addItem = () => {
    const normalized = normalizePrescriptionItem(draftItem);
    if (!prescriptionItemIsComplete(normalized)) {
      onFeedback("Informe medicamento, posologia/frequência e quantidade antes de incluir o item.");
      return;
    }
    setItems(current => [...current, normalized]);
    setDraftItem(emptyItem());
  };

  const save = async () => {
    if (!canCreate) return onFeedback("A prescrição só pode ser gerada pelo médico responsável durante o atendimento, com CRM cadastrado.");
    if (!prescriptionDate) return onFeedback("Informe a data da prescrição médica.");
    if (!selectedSpecialty) return onFeedback("Selecione ou cadastre a especialidade que será impressa no receituário.");
    if (prescriptionCategory === "Medicamento controlado" && !patientAddress.trim()) return onFeedback("Cadastre o endereço completo do paciente antes de emitir uma prescrição de medicamento controlado.");
    if (!items.length) return onFeedback("Inclua pelo menos um medicamento na prescrição.");
    setBusy(true);
    try {
      const saved = await onSave({ prescriptionCategory, prescriptionDate, specialty: selectedSpecialty, items, generalInstructions });
      if (saved) {
        setItems([]);
        setGeneralInstructions("");
        setDraftItem(emptyItem());
        setPrescriptionDate(normalizePrescriptionDate(""));
      }
    } finally {
      setBusy(false);
    }
  };

  const medicationKey = (recordId: string, itemId: string) => `${recordId}::${itemId}`;
  const togglePrescription = (record: MedicalPrescriptionRecord) => {
    const selecting = !selectedPrescriptionIds.includes(record.id);
    const recordKeys = record.items.map(item => medicationKey(record.id, item.id));
    setSelectedPrescriptionIds(current => selecting ? [...current, record.id] : current.filter(id => id !== record.id));
    setSelectedMedicationKeys(current => selecting
      ? Array.from(new Set([...current, ...recordKeys]))
      : current.filter(key => !recordKeys.includes(key))
    );
  };
  const toggleMedication = (recordId: string, itemId: string) => {
    const key = medicationKey(recordId, itemId);
    setSelectedMedicationKeys(current => current.includes(key) ? current.filter(value => value !== key) : [...current, key]);
  };
  const reusePrescription = (record: MedicalPrescriptionRecord) => {
    if (!canCreate) return onFeedback("Somente médico com CRM cadastrado pode criar uma nova prescrição.");
    const copiedItems = record.items.map(item => ({ ...item, id: crypto.randomUUID() }));
    setItems(current => [...current, ...copiedItems]);
    setPrescriptionCategory(record.prescriptionCategory === "Medicamento controlado" ? "Medicamento controlado" : "Comum");
    if (!generalInstructions.trim() && record.generalInstructions.trim()) setGeneralInstructions(record.generalInstructions);
    onFeedback("Medicamentos copiados para uma nova prescrição. A receita anterior foi preservada e não pode ser alterada nem apagada.");
  };
  const consolidatePrescriptions = async () => {
    if (!canCreate) return onFeedback("A receita consolidada só pode ser gerada pelo médico responsável durante o atendimento.");
    if (!prescriptionDate) return onFeedback("Informe a data da nova prescrição consolidada.");
    if (!selectedSpecialty) return onFeedback("Selecione ou cadastre a especialidade que será impressa no receituário.");
    if (selectedPrescriptionIds.length < 2) return onFeedback("Selecione pelo menos duas prescrições para reuni-las.");
    const sources = availableRecords.filter(record => selectedPrescriptionIds.includes(record.id));
    const consolidatedItems = sources.flatMap(record => record.items
      .filter(item => selectedMedicationKeys.includes(medicationKey(record.id, item.id)))
      .map(item => ({ ...item, id: crypto.randomUUID() }))
    );
    if (!consolidatedItems.length) return onFeedback("Selecione pelo menos um medicamento para a nova receita.");
    const instructions = Array.from(new Set(sources.map(record => record.generalInstructions.trim()).filter(Boolean))).join("\n\n");
    setBusy(true);
    try {
      const saved = await onSave({ prescriptionCategory, prescriptionDate, specialty: selectedSpecialty, items: consolidatedItems, generalInstructions: instructions });
      if (saved) {
        setSelectedPrescriptionIds([]);
        setSelectedMedicationKeys([]);
        setPrescriptionDate(normalizePrescriptionDate(""));
        onFeedback("Nova receita consolidada criada. As prescrições originais foram preservadas.");
      }
    } finally {
      setBusy(false);
    }
  };

  return <div className="prescription-panel">
    <header className="prescription-workspace-header">
      <div><small>RECEITUÁRIO DO ATENDIMENTO</small><h3>Nova prescrição</h3><p>Inclua os medicamentos, revise as notas e salve antes de imprimir.</p></div>
      <label className="prescription-date-field"><small>DATA DA PRESCRIÇÃO</small><input aria-label="Data da prescrição médica" type="date" value={prescriptionDate} onChange={event => setPrescriptionDate(event.target.value)} /></label>
    </header>
    {canCreate ? <div className="prescription-workspace-grid">
      <section className="prescription-compose" aria-label="Formulário da prescrição médica">
        <section className="prescription-specialty-catalog" aria-label="Cadastro de especialidades do receituário">
          <div><b>Especialidade no cabeçalho *</b><small>Cadastre uma vez e selecione a especialidade que será impressa nesta prescrição.</small></div>
          <label>Especialidade selecionada<select value={selectedSpecialty} onChange={event => setSelectedSpecialty(event.target.value)}><option value="">Selecione uma especialidade</option>{specialties.map(specialty => <option key={specialty}>{specialty}</option>)}</select></label>
          <div className="prescription-specialty-register"><input value={newSpecialty} onChange={event => setNewSpecialty(event.target.value)} placeholder="Ex.: Clínica Médica e Gastroenterologia" /><button className="secondary" type="button" disabled={specialtyBusy} onClick={() => void registerSpecialty()}>{specialtyBusy ? "Salvando…" : "＋ Cadastrar especialidade"}</button></div>
          {specialties.length > 0 && <div className="prescription-specialty-list">{specialties.map(specialty => <span className={specialty === selectedSpecialty ? "selected" : ""} key={specialty}><button type="button" onClick={() => setSelectedSpecialty(specialty)}>{specialty}</button><button type="button" aria-label={`Remover ${specialty} do cadastro`} disabled={specialtyBusy} onClick={() => void onRemoveSpecialty(specialty)}>×</button></span>)}</div>}
        </section>
        <section className={prescriptionCategory === "Medicamento controlado" ? "prescription-category controlled" : "prescription-category"}>
          <label>Tipo de prescrição *<select value={prescriptionCategory} onChange={event => setPrescriptionCategory(event.target.value as MedicalPrescriptionDraft["prescriptionCategory"])}><option>Comum</option><option>Medicamento controlado</option></select></label>
          {prescriptionCategory === "Medicamento controlado" && <div><b>Endereço obrigatório no receituário controlado</b><span>{patientAddress || "Endereço não cadastrado. Atualize o cadastro do paciente antes de salvar."}</span></div>}
        </section>
        <div className="prescription-fields">
          <label>Medicamento *<input value={draftItem.medication} onChange={event => setDraftItem(current => ({ ...current, medication: event.target.value }))} placeholder="Nome do medicamento" /></label>
          <label>Apresentação / concentração<input value={draftItem.presentation} onChange={event => setDraftItem(current => ({ ...current, presentation: event.target.value }))} placeholder="Ex.: comprimido 500 mg" /></label>
          <label>Via<select value={draftItem.route} onChange={event => setDraftItem(current => ({ ...current, route: event.target.value }))}><option>Via oral</option><option>Uso tópico</option><option>Via sublingual</option><option>Via inalatória</option><option>Via intramuscular</option><option>Via subcutânea</option><option>Outra via</option></select></label>
          <label>Posologia / frequência *<input value={draftItem.frequency} onChange={event => setDraftItem(current => ({ ...current, frequency: event.target.value }))} placeholder="Ex.: 1 comprimido a cada 8 horas" /></label>
          <label>Duração<input value={draftItem.duration} onChange={event => setDraftItem(current => ({ ...current, duration: event.target.value }))} placeholder="Ex.: por 7 dias" /></label>
          <label>Quantidade *<input value={draftItem.quantity} onChange={event => setDraftItem(current => ({ ...current, quantity: event.target.value }))} placeholder="Ex.: 21 comprimidos" /></label>
          <label className="prescription-wide">Orientação específica<input value={draftItem.instructions} onChange={event => setDraftItem(current => ({ ...current, instructions: event.target.value }))} placeholder="Ex.: tomar após as refeições" /></label>
          <button className="secondary prescription-add-same" type="button" onClick={addItem}>{items.length ? "＋ Adicionar outro medicamento à mesma prescrição" : "＋ Incluir primeiro medicamento"}</button>
        </div>
        {items.length > 0 ? <div className="prescription-draft-list"><div className="prescription-same-consultation"><span>MESMA CONSULTA</span><b>{items.length} medicamento(s) reunido(s) nesta prescrição</b><small>Você pode adicionar outros medicamentos antes de salvar. Todos serão gravados e impressos no mesmo documento.</small></div>{items.map((item, index) => <article key={item.id}><span><strong>{index + 1}. {item.medication}{item.presentation ? ` — ${item.presentation}` : ""}</strong><small>{[item.route, item.frequency, item.duration, item.quantity].filter(Boolean).join(" • ")}{item.instructions ? ` • ${item.instructions}` : ""}</small></span><button type="button" onClick={() => setItems(current => current.filter(candidate => candidate.id !== item.id))}>Remover</button></article>)}</div> : <div className="prescription-empty-draft">Nenhum medicamento incluído. Preencha os campos acima e clique em <b>Incluir primeiro medicamento</b>.</div>}
        <button className="primary prescription-save" type="button" disabled={busy || !items.length} onClick={() => void save()}>{busy ? "Salvando…" : "Salvar prescrição"}</button>
      </section>
      <aside className="prescription-notes" aria-label="Notas da prescrição">
        <div><b>Notas</b><span>{items.length} medicamento(s)</span></div>
        <p>Registre recomendações que devem acompanhar toda a prescrição. Elas serão preservadas no prontuário e incluídas na impressão.</p>
        <label className="prescription-general">Orientações gerais<textarea value={generalInstructions} onChange={event => setGeneralInstructions(event.target.value)} placeholder="Ex.: manter hidratação, observar reações e retornar em caso de piora" /></label>
        <ul><li>Confirme medicamento, concentração e via.</li><li>Informe posologia, duração e quantidade.</li><li>Revise alergias e possíveis interações antes de salvar.</li></ul>
      </aside>
    </div> : <div className="prescription-locked">Para gerar uma nova prescrição, o paciente deve estar em atendimento com o médico responsável e o CRM precisa estar cadastrado.</div>}
    <div className="prescription-history"><div className="prescription-history-heading"><span><b>Histórico de prescrições do paciente</b><small>O médico atual pode reutilizar medicamentos em uma nova receita. As prescrições anteriores são imutáveis e não podem ser apagadas.</small></span>{selectedPrescriptionIds.length > 1 && <button className="primary" type="button" disabled={busy || !selectedMedicationKeys.length} onClick={() => void consolidatePrescriptions()}>{busy ? "Reunindo…" : `Reunir em nova receita (${selectedMedicationKeys.length})`}</button>}</div>{availableRecords.length ? [...availableRecords].sort((left, right) => right.createdAt.localeCompare(left.createdAt)).map(record => <article className={selectedPrescriptionIds.includes(record.id) ? "prescription-source-selected" : ""} key={record.id}><label className="prescription-source"><input type="checkbox" checked={selectedPrescriptionIds.includes(record.id)} onChange={() => togglePrescription(record)} /><span><strong>Prescrição de {formatPrescriptionDate(record)}</strong><small>{record.prescriptionCategory === "Medicamento controlado" ? "Medicamento controlado" : "Receita comum"} • Consulta de {new Date(`${record.consultationDate}T12:00:00`).toLocaleDateString("pt-BR")} • {record.items.length} medicamento(s) • {record.professionalName} • {record.council} nº {record.registration}</small></span></label><div className="prescription-history-actions"><button className="secondary" type="button" disabled={!canCreate} onClick={() => reusePrescription(record)}>Usar na nova prescrição</button><button className="secondary" type="button" onClick={() => onPrint(record)}>Imprimir com data</button><button className="secondary prescription-print-without-date" type="button" onClick={() => onPrint(record, { hideDate: true })}>Imprimir sem data</button></div>{selectedPrescriptionIds.includes(record.id) && <div className="prescription-source-medications">{record.items.map(item => <label key={item.id}><input type="checkbox" checked={selectedMedicationKeys.includes(medicationKey(record.id, item.id))} onChange={() => toggleMedication(record.id, item.id)} /><span><b>{item.medication}</b>{item.presentation ? ` — ${item.presentation}` : ""}<small>{item.frequency} • {item.quantity}</small></span></label>)}</div>}</article>) : <div className="empty-state">Nenhuma prescrição anterior foi localizada para este paciente.</div>}</div>
  </div>;
}

export function PrintableMedicalPrescription({ record, hideDate = false }: { record: MedicalPrescriptionRecord; hideDate?: boolean }) {
  return <section className="prescription-print-document" aria-hidden="true">
    <header className="prescription-print-header">
      <div className="prescription-professional"><strong>{record.professionalName}</strong><small>{record.council} nº {record.registration} • {record.specialty}</small><small>Vivaclin Saúde • (31) 92009-0831</small>{record.prescriptionCategory === "Medicamento controlado" && <small className="controlled-prescription-label">MEDICAMENTO CONTROLADO</small>}</div>
      <PrintableClinicMark />
    </header>
    <div className={hideDate ? "prescription-patient prescription-patient-without-date" : "prescription-patient"}><b>Nome: {record.patientName}</b><span>CPF: {record.patientCpf || "Não informado"}</span>{!hideDate && <span>Data da prescrição: {formatPrescriptionPrintDate(record)}</span>}{record.prescriptionCategory === "Medicamento controlado" && <span className="prescription-patient-address">Endereço: {record.patientAddress || "Não informado"}</span>}</div>
    <ol>{record.items.map(item => <li key={item.id}><div className="prescription-item-title"><b>{item.medication}{item.presentation ? `, ${item.presentation}` : ""}</b><strong>{item.quantity}</strong></div><p>{[item.route, item.frequency, item.duration].filter(Boolean).join(" • ")}</p>{item.instructions && <p>{item.instructions}</p>}</li>)}</ol>
    {record.generalInstructions && <div className="prescription-print-notes"><b>Orientações gerais</b><p>{record.generalInstructions}</p></div>}
    <footer><span>Rua Sete de Setembro, n. 863, CX1, Nacional - Vivaclin Saúde</span></footer>
  </section>;
}
