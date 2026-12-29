import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import next from "next";

const chrome = process.env.VIVACLIN_TEST_CHROME;
const interactive = process.env.VIVACLIN_TEST_BROWSER_FIXTURE === "1";
const classificationEvidence = process.env.VIVACLIN_TEST_CLASSIFICACAO;
const fiscalFixtureMode = process.env.VIVACLIN_TEST_FISCAL_LINKS === "1";
const weeklyPresentationMode = process.env.VIVACLIN_TEST_AGENDA_9717 === "1";
const classificationMode = Boolean(classificationEvidence || fiscalFixtureMode);
const fiscalFixtures = fiscalFixtureMode
  ? (await import("../../automacao/massa-sintetica-960.mjs")).fiscalBookingFixtures
  : [
  { id: 51, name: "Dra. Danielle (fictícia)", isDoctor: true, council: "CRM/MG", registration: "CRM/MG 97.775" },
  { id: 52, name: "Dra. Juliana (fictícia)", isDoctor: true, council: "CRM/MG", registration: "100.919/MG" },
].map(item => ({ ...item, active: true, specialty: "Clínico Geral" }));
assert.ok(chrome || interactive, "Informe o Chromium local ou ative a fixture de navegação.");
const profile = interactive ? undefined : await mkdtemp(join(tmpdir(), "vivaclin-agenda-970-"));
const app = next({ dev: false, hostname: "127.0.0.1" });
const professional = { id: 42, name: "Profissional Fictício", specialty: "Gastroenterologia", active: true, email: "profissional@example.test", isDoctor: true };
const patient = { id: "patient970", name: "Paciente Fictício", cpf: "", phone: "", preferredPlan: "Particular", active: true };
let role = "Master";
let conflict = true;
let multiple = false;
let appointments = [];
let submitted;
let browser;
let socket;
let signedIn = true;

async function until(check, reason) {
  for (let i = 0; i < 120; i++) {
    const result = await check();
    if (result) return result;
    await delay(150);
  }
  throw new Error(reason);
}

await app.prepare();
const handle = app.getRequestHandler();
const server = createServer(async (request, response) => {
  const url = new URL(request.url, "http://127.0.0.1");
  const path = url.pathname;
  if (!path.startsWith("/api/")) {
    const selectedRole = url.searchParams.get("perfil");
    if (interactive && path === "/" && ["Master", "Administrador", "Gerente", "Usuário"].includes(selectedRole)) {
      role = selectedRole;
      conflict = role === "Master";
      multiple = role === "Gerente";
      appointments = [];
    }
    await handle(request, response);
    return;
  }
  response.setHeader("Content-Type", "application/json");
  response.setHeader("Cache-Control", "no-store");
  if (path === "/api/auth/session") {
    response.end(JSON.stringify({ user: signedIn ? { id: 1, username: "teste@example.test", name: "Conta Fictícia", role, mustChangePassword: false } : null }));
  } else if (path === "/api/patient-portal/session" && weeklyPresentationMode) {
    response.statusCode = 401;
    response.end("{}");
  } else if (path === "/api/public-booking" && weeklyPresentationMode) {
    response.end(JSON.stringify({
      modalities: [], specialties: [], professionals: [], plans: ["Particular"],
      insurancePlans: [], acquisitionSources: [], prices: {},
    }));
  } else if (path === "/api/appointments/manage" && request.method === "GET") {
    response.end(JSON.stringify({ requests: [] }));
  } else if (path === "/api/marketing/birthdays" && request.method === "GET") {
    response.end(JSON.stringify({ birthdays: [] }));
  } else if (path === "/api/clinic-state" && request.method === "GET") {
    const entry = multiple ? { ...professional, specialty: "Gastroenterologia • Clínico Geral" } : professional;
    const professionals = classificationMode ? [...fiscalFixtures, { ...entry, specialty: "Clínico Geral" }] : [entry];
    const configItems = classificationMode ? {
      "Convênios": ["Particular", "Convênio fictício", "Consultas Externas"].map(name => ({ name, active: true })),
    } : undefined;
    const weeklySchedules = weeklyPresentationMode ? {
      "42:Presencial": { minutes: 30, days: Array.from({ length: 7 }, () => [870]) },
    } : undefined;
    response.end(JSON.stringify({ payload: { appointments, patients: [patient], professionals, configItems, users: [], scheduleBlocks: [], weeklySchedules } }));
  } else if (path === "/api/clinic-state" && request.method === "PUT") {
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    const body = JSON.parse(Buffer.concat(chunks).toString());
    if (body.agendaBooking) {
      submitted = body;
      if (conflict) {
        conflict = false;
        response.statusCode = 409;
        response.end(JSON.stringify({ error: "A agenda mudou. O horário selecionado foi mantido." }));
        return;
      }
      appointments.push(...body.appointments);
    } else if (fiscalFixtureMode && Array.isArray(body.appointments)) {
      appointments = body.appointments;
    }
    response.end(JSON.stringify({ saved: true }));
  } else {
    response.end("{}");
  }
});

try {
  await new Promise((resolve, reject) => server.listen(0, "127.0.0.1", resolve).once("error", reject));
  const origin = `http://127.0.0.1:${server.address().port}`;
  if (interactive) {
    console.log(origin);
    await new Promise(resolve => process.once("SIGINT", resolve));
    process.exitCode = 0;
  } else {
  browser = spawn(chrome, ["--headless=new", "--no-first-run", "--disable-background-networking",
    ...(weeklyPresentationMode ? ["--disable-gpu", "--disable-software-rasterizer"] : []),
    "--remote-debugging-port=0", "--remote-debugging-address=127.0.0.1", `--user-data-dir=${profile}`,
    "--proxy-server=127.0.0.1:1", "--proxy-bypass-list=127.0.0.1", "about:blank"], { windowsHide: true, stdio: ["ignore", "ignore", "pipe"] });
  let browserError;
  browser.stderr.setEncoding("utf8");
  browser.stderr.on("data", message => process.stderr.write(message));
  browser.once("error", error => { browserError = error; });
  const port = await until(async () => {
    if (browserError) throw browserError;
    if (browser.exitCode !== null) throw new Error(`Chromium encerrou com código ${browser.exitCode}`);
    return (await readFile(join(profile, "DevToolsActivePort"), "utf8").catch(() => "")).split(/\r?\n/)[0];
  }, "Chromium não abriu a sessão local de teste.");
  const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  socket = new WebSocket(targets.find(target => target.type === "page").webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.addEventListener("open", resolve, { once: true });
    socket.addEventListener("error", reject, { once: true });
  });
  let id = 0;
  const pending = new Map();
  socket.addEventListener("message", event => {
    const message = JSON.parse(event.data);
    pending.get(message.id)?.(message);
    pending.delete(message.id);
  });
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const requestId = ++id;
    pending.set(requestId, message => message.error ? reject(new Error(message.error.message)) : resolve(message.result));
    socket.send(JSON.stringify({ id: requestId, method, params }));
  });
  const evaluate = async expression => {
    const result = await send("Runtime.evaluate", { expression, returnByValue: true });
    if (!result || result.exceptionDetails) return undefined;
    return result.result.value;
  };
  const select = (selector, value) => evaluate(`(() => {
    const control = document.querySelector(${JSON.stringify(selector)});
    if (!control || ![...control.options].some(option => option.value === ${JSON.stringify(value)})) return false;
    control.value = ${JSON.stringify(value)};
    control.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  })()`);
  const clickButton = label => evaluate(`(() => {
    const button = [...document.querySelectorAll("button")].find(item => !item.disabled &&
      (item.textContent.trim() === ${JSON.stringify(label)} ||
        (item.closest(".sidebar") && item.textContent.trim().endsWith(${JSON.stringify(label)}))));
    button?.click();
    return Boolean(button);
  })()`);
  const field = label => evaluate(`[...document.querySelectorAll("label")].find(label => label.firstChild?.textContent.trim() === ${JSON.stringify(label)})?.querySelector("select,input")?.value`);
  const pickSlot = time => evaluate(`(() => {
    const slot = [...document.querySelectorAll(".agenda-slot-free")].find(row => row.querySelector("time").textContent === ${JSON.stringify(time)});
    const button = slot?.querySelector(".agenda-free-actions button");
    if (!button || button.disabled) return false;
    button.click();
    return true;
  })()`);

  if (weeklyPresentationMode) {
    await send("Emulation.setDeviceMetricsOverride", { width: 1920, height: 1050, deviceScaleFactor: 1, mobile: false });
    await send("Page.navigate", { url: origin });
    await until(() => clickButton("Agenda do Dia"), "Menu Agenda ausente.");
    const dayCount = () => evaluate('document.querySelectorAll(".agenda-week-day").length');
    await until(async () => await dayCount() === 7, "Semana completa ausente.");
    assert.equal(await evaluate('document.querySelectorAll(".agenda-week-today h3[aria-current=date]").length'), 1);
    assert.ok(await select(".agenda-week-navigation label:last-child select", "uteis"));
    await until(async () => await dayCount() === 5, "Dias úteis ausentes.");
    assert.ok(await select(".agenda-week-navigation label:last-child select", "completa"));
    await until(async () => await dayCount() === 7, "Semana completa não restaurada.");
    assert.ok(await evaluate(`(() => {
      const nextWeek = document.querySelector('button[aria-label="Próxima semana"]');
      nextWeek?.click();
      return Boolean(nextWeek);
    })()`));
    await until(() => evaluate('document.querySelector(".agenda-week-free.agenda-week-entry")?.querySelector("time").textContent === "14:30"'), "Horário configurado ausente.");
    // 9.7.31: all days have a full aligned display grid; only the marked
    // 14:30 window is bookable in this deliberately sparse fixture.
    const expectedGrid = Array.from({ length: 22 }, (_, i) => `${String(8 + Math.floor(i / 2)).padStart(2,"0")}:${i % 2 ? "30" : "00"}`);
    assert.deepEqual(await evaluate('[...new Set([...document.querySelectorAll(".agenda-week-entry time")].map(item => item.textContent))]'), expectedGrid);
    assert.deepEqual(await evaluate('[...new Set([...document.querySelectorAll(".agenda-week-free.agenda-week-entry time")].map(item => item.textContent))]'), ["14:30"]);
    assert.equal(await evaluate('document.querySelector(".agenda-week-unavailable .agenda-week-status")?.textContent'), "Indisponível");
    const beforeFilter = await evaluate('[...document.querySelectorAll(".agenda-week-row")].map(row => row.getBoundingClientRect().top)');
    assert.ok(await clickButton("+ Disponível"));
    await until(() => evaluate('document.querySelector(".agenda-week-unavailable.agenda-week-entry").style.visibility === "hidden"'), "Filtro Disponível não ocultou os indisponíveis.");
    assert.deepEqual(await evaluate('[...document.querySelectorAll(".agenda-week-row")].map(row => row.getBoundingClientRect().top)'), beforeFilter);
    assert.ok(await clickButton("✎ Consulta"));
    await until(() => evaluate('document.querySelectorAll(".agenda-week-legend button[aria-pressed=true]").length === 2'), "Filtros não acumulam.");
    assert.deepEqual(await evaluate('[...document.querySelectorAll(".agenda-week-row")].map(row => row.getBoundingClientRect().top)'), beforeFilter);
    assert.equal(await evaluate('document.querySelector(".agenda-week-free.agenda-week-entry [aria-hidden=true]").textContent'), "+");
    await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    await until(() => evaluate('(() => { const grid = document.querySelector(".agenda-week-scroll"); return grid.scrollWidth > grid.clientWidth && document.documentElement.scrollWidth === document.documentElement.clientWidth; })()'), "Grade móvel precisa rolar dentro da Agenda.");
    await evaluate('document.querySelector(".agenda-week-free.agenda-week-entry:not(:disabled)")?.click()');
    await until(async () => await field("Horário da consulta") === "14:30", "Marcação não recebeu o horário selecionado.");
    console.log("9.7.17: semana, dias úteis, dia atual, horário configurado, navegação móvel e abertura da Marcação aprovados.");
    signedIn = false;
    for (const [path, openLogin] of [["/", false], ["/portal-paciente", false], ["/portal-paciente", true]]) {
      await send("Page.navigate", { url: origin + path + (openLogin ? "?entrada=1" : "") });
      if (openLogin) await until(() => clickButton("Já sou paciente"), "Entrada do Portal ausente.");
      for (const width of [390, 1440]) {
        await send("Emulation.setDeviceMetricsOverride", { width, height: 950, deviceScaleFactor: 1, mobile: width === 390 });
        await until(() => evaluate(`(() => {
          const image = [...document.querySelectorAll(${JSON.stringify(openLogin ? ".vivaclin-portal-story .patient-booking-photo" : ".patient-booking-photo")})].find(item => item.getBoundingClientRect().width > 0);
          if (!image || !image.complete || !image.currentSrc.endsWith("/vivaclin-danielle-juliana-9717.webp")) return false;
          const { width, height } = image.getBoundingClientRect();
          return image.naturalWidth === 412 && image.naturalHeight === 376 && width > 0 && Math.abs(height - width * 376 / 412) < 1;
        })()`), `Fotografia ou proporção incorreta em ${path} a ${width} px.`);
      }
    }
    console.log("9.7.17: fotografia e proporção aprovadas na entrada e no Portal, em 390 e 1440 px.");
  } else if (process.env.VIVACLIN_TEST_MARKETING === "1") {
    await send("Page.navigate", { url: origin });
    await until(() => clickButton("Estatísticas de Marketing"), "Menu Marketing ausente.");
    await until(() => clickButton("Aniversariantes da Semana"), "Atalho de aniversariantes ausente.");
    const birthdayPage = () => evaluate('Boolean(document.querySelector("[data-module-back]"))');
    const mainPage = () => evaluate('Boolean(document.querySelector(".marketing-period-filter"))');
    await until(birthdayPage, "Página de aniversariantes ausente.");
    assert.ok(await clickButton("Estatísticas de Marketing"));
    await until(mainPage, "O menu lateral não retornou à página principal.");
    assert.ok(await clickButton("Aniversariantes da Semana"));
    await until(birthdayPage, "Página de aniversariantes ausente ao reabrir.");
    assert.ok(await clickButton("← Voltar"));
    await until(mainPage, "O botão Voltar não retornou à página principal.");
    console.log("Marketing: retorno pelo menu ativo e pelo botão Voltar aprovados.");
  } else if (classificationMode) {
    await send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 1050, deviceScaleFactor: 1, mobile: false });
    const changeField = (label, value) => evaluate(`(() => {
      const input = [...document.querySelectorAll("label")].find(item => item.firstChild?.textContent.trim() === ${JSON.stringify(label)})?.querySelector("select");
      if (!input || ![...input.options].some(option => option.value === ${JSON.stringify(value)})) return false;
      input.value = ${JSON.stringify(value)};
      input.dispatchEvent(new Event("change", { bubbles: true }));
      return true;
    })()`);
    for (const [index, name] of [...fiscalFixtures.map(item => item.name), professional.name].entries()) {
      await send("Page.navigate", { url: origin + "/?classificacao=" + index });
      await until(() => clickButton("Consultas"), "Menu Consultas ausente.");
      await until(() => changeField("Profissional", name), `Profissional fictício ausente: ${name}`);
      await until(async () => await field("Profissional") === name, "Seleção profissional não confirmada.");
      if (index < 2) {
        await until(() => changeField("Convênio", "Convênio fictício"), "Convênio inicial ausente.");
        assert.equal(await field("Classificação da consulta"), "clinic");
        assert.deepEqual(await evaluate(`[...document.querySelectorAll(".booking-classification option")].map(item => item.textContent)`),
          ["Clínica", "Externa"]);
        assert.equal(await evaluate(`document.querySelector(".booking-classification").previousElementSibling.firstChild.textContent`), "Profissional");
        await changeField("Classificação da consulta", "external");
        await until(async () => await field("Convênio") === "Consultas Externas", "Convênio externo não vinculado.");
      } else assert.equal(await evaluate(`Boolean(document.querySelector(".booking-classification"))`), false);
      await evaluate(`(document.querySelector(".booking-classification") || [...document.querySelectorAll("label")].find(item => item.firstChild?.textContent.trim() === "Profissional")).scrollIntoView({block:"center"})`);
      if (classificationEvidence) {
        const screenshot = await send("Page.captureScreenshot", { format: "png" });
        await writeFile(join(classificationEvidence, `9.7.0-classificacao-${index + 1}.png`), Buffer.from(screenshot.data, "base64"));
      }
      if (fiscalFixtureMode && index < 2) {
        await until(() => evaluate(`(() => {
          const input = document.querySelector(".booking-patient-field input");
          if (!input) return false;
          input.focus();
          Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, "Paciente Fict");
          input.dispatchEvent(new Event("input", { bubbles: true }));
          return true;
        })()`), "Busca de paciente ausente.");
        await until(() => evaluate(`(() => {
          const suggestion = document.querySelector(".patient-suggestions button");
          suggestion?.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
          return Boolean(suggestion);
        })()`), "Paciente fictício não encontrado.");
        await until(async () => await field("Convênio") === "Consultas Externas", "O convênio preferido do paciente sobrescreveu a classificação.");
        await evaluate(`(() => {
          const input = [...document.querySelectorAll("label")].find(item => item.firstChild?.textContent === "Data")?.querySelector("input");
          const date = new Date();
          date.setDate(date.getDate() + ${7 + index});
          const local = [date.getFullYear(), String(date.getMonth()+1).padStart(2,"0"), String(date.getDate()).padStart(2,"0")].join("-");
          Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, local);
          input.dispatchEvent(new Event("input", { bubbles: true }));
        })()`);
        const date = await field("Data");
        const timeSelected = await evaluate(`(() => {
          const control = [...document.querySelectorAll("label")].find(item => item.firstChild?.textContent === "Horário da consulta")?.querySelector("select");
          const option = control && [...control.options].find(item => !item.disabled && item.value === "14:30");
          if (!option) return false;
          control.value = option.value;
          control.dispatchEvent(new Event("change", { bubbles: true }));
          return true;
        })()`);
        assert.ok(timeSelected, "Horário fictício 14:30 não está disponível.");
        await until(() => clickButton("Confirmar agendamento"), "Ação de confirmar ausente.");
        try {
          await until(() => appointments.some(item => item.professionalId === fiscalFixtures[index].id && item.plan === "Consultas Externas"), "A classificação não foi gravada.");
        } catch (error) {
          console.error(await evaluate(`({ aviso: document.querySelector(".toast")?.textContent, pendencias: [...document.querySelectorAll("form :invalid")].map(item => item.closest("label")?.firstChild?.textContent), paciente: document.querySelector(".booking-patient-field input")?.value })`));
          throw error;
        }
        await send("Page.navigate", { url: origin + "/?classificacao=reload-" + index });
        await until(() => clickButton("Agenda do Dia"), "Agenda ausente após recarregar.");
        await until(() => select(".agenda-week-filters select", name), "Profissional ausente após recarregar.");
        await until(() => evaluate(`(() => {
          const tab = [...document.querySelectorAll(".agenda-view-tabs button")].find(item => item.textContent === "Consultas");
          tab?.click();
          return Boolean(tab);
        })()`), "Aba de consultas ausente.");
        await evaluate(`(() => {
          for (const label of document.querySelectorAll(".agenda-period-view label")) {
            if (!["Data inicial", "Data final"].includes(label.firstChild?.textContent)) continue;
            const input = label.querySelector("input");
            Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, ${JSON.stringify(date)});
            input.dispatchEvent(new Event("input", { bubbles: true }));
          }
        })()`);
        await until(() => clickButton(patient.name), "Consulta gravada não aparece após recarregar.");
        await until(() => evaluate(`[...document.querySelectorAll(".agenda-detail-fields dt")].some(item => item.textContent === "Classificação" && item.nextElementSibling.textContent === "Externa")`), "Classificação salva não aparece nos detalhes.");
      }
      console.log(`${name}: classificação ${index < 2 ? "presente e vinculada" : "ausente"}.`);
    }
  } else for (const profileRole of ["Master", "Administrador", "Gerente", "Usuário"]) {
    role = profileRole;
    conflict = profileRole === "Master";
    multiple = profileRole === "Gerente";
    appointments = [];
    submitted = null;
    await send("Page.navigate", { url: origin + "/?perfil=" + encodeURIComponent(profileRole) });
    await until(() => evaluate(`new URLSearchParams(location.search).get("perfil") === ${JSON.stringify(profileRole)}`), `${role}: página fictícia não carregou`);
    try {
      await until(() => clickButton("Agenda do Dia"), `${role}: menu da Agenda ausente`);
    } catch (error) {
      console.error(await evaluate(`({
        title: document.title,
        state: document.readyState,
        text: document.body?.innerText.slice(0, 240),
        resources: performance.getEntriesByType("resource").map(entry => ({
          path: new URL(entry.name).pathname, status: entry.responseStatus,
        })).filter(entry => entry.status !== 200 || entry.path.startsWith("/api/")).slice(0, 20),
      })`));
      throw error;
    }
    await until(() => select(".agenda-board-toolbar select", professional.name), `${role}: seleção de profissional ausente`);
    const date = await evaluate(`(() => {
      const value = new Date();
      value.setDate(value.getDate() + 1);
      return [value.getFullYear(), String(value.getMonth() + 1).padStart(2, "0"), String(value.getDate()).padStart(2, "0")].join("-");
    })()`);
    await until(() => evaluate(`(() => { const nextDay = document.querySelector('.agenda-day-head button:last-child'); nextDay?.click(); return Boolean(nextDay); })()`), `${role}: navegação de data ausente`);
    await until(() => pickSlot("14:30"), `${role}: horário fictício não encontrado`);
    await until(async () => await field("Data") === date, `${role}: data perdida`);
    assert.equal(await field("Profissional"), professional.name, role);
    assert.equal(await field("Horário da consulta"), "14:30", role);
    assert.equal(await field("Especialidade"), multiple ? "" : "Gastroenterologia", role);
    if (multiple) {
      assert.ok(await evaluate(`(() => {
        const select = [...document.querySelectorAll("label")].find(item => item.firstChild?.textContent.trim() === "Especialidade")?.querySelector("select");
        select.value = "Gastroenterologia";
        select.dispatchEvent(new Event("change", { bubbles: true }));
        return true;
      })()`));
      assert.equal(await field("Horário da consulta"), "14:30", role);
    }
    assert.ok(await clickButton("＋ Cadastrar novo paciente"));
    assert.ok(await evaluate(`document.body.innerText.includes("Dados pessoais")`));
    assert.ok(await evaluate(`(() => {
      const input = document.querySelector(".booking-patient-field input");
      input.focus();
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, "Paciente Fict");
      input.dispatchEvent(new Event("input", { bubbles: true }));
      return true;
    })()`));
    await until(() => evaluate(`(() => {
      const suggestion = document.querySelector(".patient-suggestions button");
      suggestion?.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
      return Boolean(suggestion);
    })()`), `${role}: paciente fictício não encontrado`);
    await until(() => clickButton("Confirmar agendamento"), `${role}: ação de confirmar ausente`);
    if (role === "Master") {
      await until(() => evaluate(`document.body.innerText.includes("O horário selecionado foi mantido")`), "Alerta de concorrência ausente");
      assert.equal(await field("Horário da consulta"), "14:30");
      await until(() => clickButton("Confirmar agendamento"), "Nova confirmação ausente");
    }
    await until(() => evaluate(`[...document.querySelectorAll(".agenda-slot-booked")].some(row => row.textContent.includes("Paciente Fictício"))`),
      `${role}: Agenda não foi atualizada`);
    assert.equal(submitted.agendaBooking.professionalId, professional.id);
    assert.equal(submitted.appointments[0].date, date);
    assert.equal(submitted.appointments[0].time, "14:30");
    console.log(`${role}: navegação, contexto, paciente e retorno à Agenda aprovados.`);
  }
  }
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  socket?.close();
  browser?.kill();
  server.closeAllConnections();
  await new Promise(resolve => server.close(resolve));
  await app.close();
}
