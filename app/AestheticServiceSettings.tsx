"use client";

import { useState } from "react";
import { aestheticServices, type AestheticService } from "./aesthetic-services";

type ServiceItem = { name: string; active: boolean; aestheticService?: Omit<AestheticService, "name"> };
type Professional = { id: number; name: string; active: boolean };

export function AestheticServiceSettings({ items, professionals, onChange, onDirty }: {
  items: ServiceItem[]; professionals: Professional[]; onChange: (items: ServiceItem[]) => void; onDirty: (dirty: boolean) => void;
}) {
  const [editing, setEditing] = useState<ServiceItem>();
  const [error, setError] = useState("");
  const [formKey, setFormKey] = useState(0);
  const [dirty, setDirty] = useState(false);
  const legacy = editing && !editing.aestheticService ? aestheticServices([{ ...editing, active: true }], undefined, true)[0] : undefined;
  const inactiveLinks = (editing?.aestheticService?.professionalIds ?? []).filter(id => !professionals.some(item => item.id === id));
  return <section className="panel module-panel aesthetic-settings">
    <h3>Serviços de Estética</h3>
    <ul>{items.filter(item => item.aestheticService || aestheticServices([{ ...item, active: true }], undefined, true).length).map(item => <li key={item.name}>
      {item.name} · {item.aestheticService?.minutes} min · {item.active ? "Ativo" : "Inativo"}
      <button className="secondary" onClick={() => {
        if (dirty && !window.confirm("Descartar alterações não salvas?")) return;
        setEditing(item); setFormKey(key => key + 1); setError(""); setDirty(false); onDirty(false);
      }}>Editar serviço</button>
    </li>)}</ul>
    {error && <p role="alert">{error}</p>}
    <form key={formKey} className="form-grid" onChange={() => { setDirty(true); onDirty(true); }} onSubmit={event => {
      event.preventDefault();
      const fields = new FormData(event.currentTarget);
      const name = String(fields.get("name") ?? "").trim();
      const minutes = Number(fields.get("minutes"));
      const price = Number(fields.get("price"));
      const professionalIds = [...new Set([...inactiveLinks, ...fields.getAll("professional").map(Number)])];
      if (!name || /[•]/.test(name) || items.some(item => item !== editing && item.name.toLocaleLowerCase("pt-BR") === name.toLocaleLowerCase("pt-BR")) ||
        !Number.isInteger(minutes) || minutes < 1 || minutes > 480 || !Number.isFinite(price) || price < 0 || !professionalIds.length) {
        setError("Informe nome único, duração, valor e ao menos um profissional vinculado à Estética.");
        return;
      }
      const id = editing?.aestheticService?.id || editing?.name && (legacy?.name || editing.name) || crypto.randomUUID();
      const service = { name, active: fields.has("active"), aestheticService: { id, minutes, price, professionalIds } };
      onChange(editing ? items.map(item => item === editing ? service : item) : [...items, service]);
      setEditing(undefined); setError(""); setFormKey(key => key + 1); setDirty(false); onDirty(false);
    }}>
      <label>Nome do serviço<input name="name" required maxLength={120} defaultValue={legacy?.name || editing?.name} /></label>
      <label>Duração em minutos<input type="number" name="minutes" required min={1} max={480} defaultValue={editing?.aestheticService?.minutes ?? legacy?.minutes} /></label>
      <label>Valor em reais<input type="number" name="price" required min={0} step="0.01" defaultValue={editing?.aestheticService?.price ?? (legacy && Number.isFinite(legacy.price) ? legacy.price : undefined)} /></label>
      <fieldset><legend>Profissionais vinculados</legend>{professionals.map(professional => <label className="form-check" key={professional.id}>
        <input type="checkbox" name="professional" value={professional.id} defaultChecked={editing?.aestheticService?.professionalIds?.includes(professional.id)} /> {professional.name}
      </label>)}{inactiveLinks.length > 0 && <small>{inactiveLinks.length} vínculo(s) histórico(s) preservado(s).</small>}</fieldset>
      <label className="form-check"><input type="checkbox" name="active" defaultChecked={editing?.active !== false} /> Serviço ativo</label>
      <div><button className="primary">Salvar serviço</button></div>
    </form>
  </section>;
}
