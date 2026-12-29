from pathlib import Path

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (
    BaseDocTemplate,
    Frame,
    KeepTogether,
    PageBreak,
    PageTemplate,
    Paragraph,
    Spacer,
    Table,
    TableStyle,
)


ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "public" / "manual-vivaclin-versao-9.6.0.pdf"

NAVY = colors.HexColor("#17243B")
ORANGE = colors.HexColor("#F4511E")
ORANGE_LIGHT = colors.HexColor("#FFF1EB")
GREEN = colors.HexColor("#218965")
GREEN_LIGHT = colors.HexColor("#ECF8F3")
BLUE = colors.HexColor("#377FA1")
BLUE_LIGHT = colors.HexColor("#EDF7FB")
AMBER = colors.HexColor("#B9781D")
AMBER_LIGHT = colors.HexColor("#FFF7E8")
INK = colors.HexColor("#354153")
MUTED = colors.HexColor("#6F7B8D")
LINE = colors.HexColor("#DDE3E8")
PAPER = colors.HexColor("#F7F9FA")

pdfmetrics.registerFont(TTFont("DejaVu", "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"))
pdfmetrics.registerFont(TTFont("DejaVu-Bold", "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"))


class ManualDocument(BaseDocTemplate):
    def __init__(self, filename, **kwargs):
        super().__init__(filename, **kwargs)
        frame = Frame(
            self.leftMargin,
            self.bottomMargin,
            self.width,
            self.height,
            leftPadding=0,
            rightPadding=0,
            topPadding=0,
            bottomPadding=0,
            id="manual",
        )
        self.addPageTemplates(PageTemplate(id="content", frames=frame, onPage=self.draw_page))

    def draw_page(self, canvas, doc):
        page_number = canvas.getPageNumber()
        if page_number == 1:
            return
        width, height = A4
        canvas.saveState()
        canvas.setFillColor(NAVY)
        canvas.rect(0, height - 14 * mm, width, 14 * mm, fill=1, stroke=0)
        canvas.setFont("DejaVu-Bold", 8)
        canvas.setFillColor(colors.white)
        canvas.drawString(18 * mm, height - 8.7 * mm, "VIVACLIN SAÚDE  |  MANUAL DO SISTEMA  |  VERSÃO 9.6.0  |  REVISÃO 960")
        canvas.setStrokeColor(LINE)
        canvas.line(18 * mm, 14 * mm, width - 18 * mm, 14 * mm)
        canvas.setFillColor(MUTED)
        canvas.setFont("DejaVu", 7.7)
        canvas.drawString(18 * mm, 10 * mm, "Manual de orientação para operadores")
        canvas.drawRightString(width - 18 * mm, 10 * mm, f"Página {page_number}")
        canvas.restoreState()


styles = getSampleStyleSheet()
base = ParagraphStyle(
    "Base",
    parent=styles["BodyText"],
    fontName="DejaVu",
    fontSize=9.2,
    leading=13.1,
    textColor=INK,
    spaceAfter=5,
)
small = ParagraphStyle("Small", parent=base, fontSize=7.7, leading=10.5, textColor=MUTED)
cover_title = ParagraphStyle("CoverTitle", parent=base, fontName="DejaVu-Bold", fontSize=27, leading=31, textColor=colors.white)
cover_text = ParagraphStyle("CoverText", parent=base, fontSize=11, leading=16, textColor=colors.HexColor("#DCE3EC"))
eyebrow = ParagraphStyle("Eyebrow", parent=base, fontName="DejaVu-Bold", fontSize=8, leading=11, textColor=ORANGE, spaceAfter=4)
section_title = ParagraphStyle("SectionTitle", parent=base, fontName="DejaVu-Bold", fontSize=18, leading=22, textColor=NAVY, spaceAfter=9)
chapter_title = ParagraphStyle("ChapterTitle", parent=base, fontName="DejaVu-Bold", fontSize=13, leading=17, textColor=NAVY, spaceAfter=5)
profile_name = ParagraphStyle("ProfileName", parent=chapter_title, fontSize=10.8, leading=13)
step_style = ParagraphStyle("Step", parent=base, leftIndent=12, firstLineIndent=-10, spaceAfter=5)
center = ParagraphStyle("Center", parent=base, alignment=TA_CENTER)


def p(text, style=base):
    return Paragraph(text, style)


def info_box(title, text, background=BLUE_LIGHT, accent=BLUE, width=167 * mm):
    box = Table([[p(f"<font color='{accent.hexval()}'><b>{title}</b></font><br/>{text}")]], colWidths=[width])
    box.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), background),
        ("BOX", (0, 0), (-1, -1), 0.7, accent),
        ("LINEBEFORE", (0, 0), (0, -1), 4, accent),
        ("LEFTPADDING", (0, 0), (-1, -1), 12),
        ("RIGHTPADDING", (0, 0), (-1, -1), 12),
        ("TOPPADDING", (0, 0), (-1, -1), 9),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 9),
    ]))
    return box


def chapter(number, title, audience, steps, notes=None):
    badge = Table([[p(f"<font color='white'><b>{number}</b></font>", center)]], colWidths=[12 * mm], rowHeights=[12 * mm])
    badge.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), ORANGE),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
    ]))
    content = [
        p(title, chapter_title),
        p(f"<font color='#377FA1'><b>Quem utiliza:</b></font> {audience}", small),
        Spacer(1, 2 * mm),
    ]
    for index, step_text in enumerate(steps, start=1):
        content.append(p(f"<font color='#218965'><b>{index}.</b></font> {step_text}", step_style))
    if notes:
        content.append(Spacer(1, 1 * mm))
        note_text = "<br/>".join(f"• {note}" for note in notes)
        content.append(info_box("Atenção", note_text, AMBER_LIGHT, AMBER, 140 * mm))
    card = Table([[badge, content]], colWidths=[17 * mm, 150 * mm])
    card.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), colors.white),
        ("BOX", (0, 0), (-1, -1), 0.7, LINE),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (0, 0), 7),
        ("RIGHTPADDING", (0, 0), (0, 0), 3),
        ("TOPPADDING", (0, 0), (-1, -1), 10),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 9),
        ("LEFTPADDING", (1, 0), (1, 0), 6),
        ("RIGHTPADDING", (1, 0), (1, 0), 10),
    ]))
    return KeepTogether([card, Spacer(1, 4 * mm)])


sections = [
    ("1", "Acesso, senha e navegação", "Todos os perfis", [
        "Acesse o sistema com o e-mail cadastrado e a senha fornecida pela administração.",
        "No primeiro acesso, substitua a senha provisória por uma senha pessoal.",
        "Use o menu lateral para abrir os módulos liberados ao seu perfil.",
        "Administrador, Gerente e Usuário podem usar a pesquisa superior para localizar paciente ou consulta.",
        "O Profissional inicia na Fila e pesquisa dentro da Fila, de Prontuários ou de Pacientes, quando autorizado.",
        "O perfil Marketing inicia nas Estatísticas de Marketing e recebe somente totais e percentuais das origens dos pacientes.",
        "Na prévia privada, use Entrar como Administrador, Entrar como Médico ou Ver painel de Marketing para testar sem senha; esses botões não funcionam em produção.",
        "Encerre a sessão ao terminar.",
    ], ["A senha é pessoal e não deve ser compartilhada.", "Menus e telas sem permissão ficam bloqueados.", "Usuários inativos não acessam busca, notificações nem módulos."]),
    ("2", "Painel Vivaclin", "Conforme o perfil", [
        "Confira consultas do dia, pacientes na fila, atendimentos e alertas.",
        "Acompanhe valores agendados, recebidos e pendentes nos indicadores.",
        "Clique nos indicadores ou use os atalhos para abrir o módulo relacionado.",
    ], None),
    ("3", "Cadastro de pacientes", "Recepção, Gerente, Administrador e profissionais autorizados", [
        "Pesquise o paciente antes de criar um novo cadastro.",
        "Clique em Novo paciente e informe o nome completo, único campo obrigatório.",
        "Complete os dados pessoais, contato, nascimento, endereço e responsável quando disponíveis.",
        "No campo Como conheceu a clínica?, selecione uma opção ativa definida pelo Administrador.",
        "No primeiro cadastro pelo Portal do Paciente, o próprio paciente também escolhe uma origem ativa.",
        "Salve e use Editar, Ver histórico ou Nova consulta na lista de pacientes.",
    ], ["A idade atual é calculada pela data de nascimento.", "Evite duplicidades usando nome, CPF ou telefone na pesquisa.", "Ao salvar, o sistema confirma a gravação no banco e repete automaticamente até três vezes se houver oscilação de conexão. Enquanto Salvar paciente exibir Salvando…, não feche o formulário. Se a conexão continuar indisponível, os dados permanecem preenchidos para uma nova tentativa."]),
    ("4", "Agendamento e gestão de consultas", "Clientes no portal público; Recepção, Gerente e Administrador no sistema interno", [
        "Na tela inicial, escolha Portal Vivaclin para o acesso dos funcionários ou Portal do Paciente para o acesso por CPF e senha.",
        "O paciente entra com CPF e senha. No primeiro acesso ou na primeira consulta, informa seus dados e cria uma senha pessoal.",
        "Quando o CPF já existir, nome, nascimento e telefone ou e-mail precisam conferir com o cadastro da clínica.",
        "O portal mostra somente o resumo da última consulta finalizada. Depois que o paciente escolhe a especialidade e o profissional, compara a escolha com esse atendimento e com o prazo de 30 dias.",
        "A escolha é classificada automaticamente como Retorno quando corresponder ao mesmo profissional e especialidade dentro do prazo; nos demais casos, será Nova consulta.",
        "O cliente escolhe Particular ou Convênio; nesse caso, aparecem somente os convênios ativos.",
        "Antes de confirmar, o portal apresenta o valor estimado. Para o IPSM, nenhum valor é mostrado ao paciente, pois o pagamento é realizado diretamente pelo convênio.",
        "Ao confirmar, o sistema grava como Agendada, entrega o protocolo e envia os dados por e-mail, incluindo o valor quando este puder ser mostrado.",
        "Na agenda interna, confira a coluna Atendimento / Convênio para visualizar a escolha feita pelo cliente.",
        "No sistema interno, selecione paciente, especialidade, profissional, data, horário, convênio, tipo e modalidade; confira o valor e salve.",
        "O perfil Usuário/Recepção pode agendar sem duplicidade de paciente, data e especialidade e sem sobreposição de horários.",
        "Para editar ou remarcar, localize a consulta e use a ação correspondente.",
        "Ao cancelar ou remarcar, informe se a iniciativa foi da Clínica ou do Paciente.",
        "Exclua apenas consultas que ainda não estejam em atendimento nem finalizadas.",
    ], ["O portal não concede acesso ao sistema interno, prontuários nem dados de outros pacientes.", "CPF e senha são obrigatórios e tentativas excessivas são bloqueadas temporariamente.", "Se o e-mail falhar, a consulta permanece agendada e o cliente deve guardar o protocolo.", "A marcação interna respeita o perfil de segurança e os conflitos de horário.", "Consultas em atendimento ou finalizadas permanecem protegidas; cancelamentos e remarcações alimentam as estatísticas."]),
    ("5", "Confirmar Presença", "Recepção, Gerente e Administrador", [
        "Abra Confirmar Presença e filtre por paciente, período ou profissional.",
        "Localize a consulta e clique em Confirmar presença.",
        "Confirme que o status mudou para Aguardando Chegar.",
        "Para desmarcar, clique em Desmarcar consulta e informe se o pedido foi do paciente ou da clínica.",
        "Para alterar data ou horário, clique em Remarcar e informe quem solicitou.",
    ], ["A desmarcação mantém o histórico, libera o horário e permite uma nova marcação."]),
    ("6", "Check-in e forma de pagamento", "Recepção, Gerente e Administrador", [
        "Localize o paciente já confirmado.",
        "Selecione a forma de pagamento na coluna própria.",
        "Use Check-in sem pagamento quando a quitação ocorrer posteriormente.",
        "Use Confirmar pagamento para registrar chegada e recebimento.",
        "Se o paciente não comparecer, use Marcar falta.",
        "Confirme que o paciente passou para Aguardando Atendimento.",
    ], ["A falta mantém o registro no histórico e libera o horário para novo agendamento.", "O check-in somente é confirmado depois da gravação no banco.", "Depois de iniciado ou finalizado o atendimento, o status gravado na consulta prevalece e o paciente não retorna ao Check-in. Registros antigos com divergência são reconciliados automaticamente ao carregar o sistema.", "Consultas faturadas seguem a regra do convênio."]),
    ("7", "Fila de Atendimento", "Recepção, Gerente, Administrador e Profissional", [
        "Administradores podem desmarcar pelo menu Mais opções, inclusive quando a consulta está aguardando atendimento ou em atendimento.",
        "Selecione o período e, se autorizado, filtre por médico ou especialidade.",
        "Use os contadores para filtrar Aguardando Chegar, Aguardando Atendimento, Em atendimento, Atendido ou Faltou.",
        "O profissional visualiza somente os pacientes vinculados à própria agenda.",
        "O médico responsável clica em Iniciar atendimento quando o paciente está Aguardando Atendimento; após a confirmação no banco, o sistema abre automaticamente o prontuário.",
        "O status Atendido só aparece depois da finalização do atendimento.",
    ], ["Fluxo correto: Aguardando Chegar → Aguardando Atendimento → Em atendimento → Atendido.", "A revisão 338 recupera a identificação médica em cadastros antigos incompletos e mantém o atendimento restrito ao profissional responsável."]),
    ("8", "Prontuários e evoluções", "Médicos, psicólogos e profissionais autorizados", [
        "Clique em Abrir prontuário. O sistema mostra somente a pessoa escolhida e identifica seus dados no cabeçalho Paciente.",
        "Na versão 3.5, cada módulo abre em uma tela isolada. Ao sair do prontuário, nenhuma lista ou botão clínico permanece na Fila, Agenda, Check-in, Confirmar Presença, Retornos ou Histórico.",
        "Confirme que o número do CRM está preenchido no cadastro profissional; sem esse dado, o prontuário fica somente para leitura.",
        "Registre a evolução usando os recursos de formatação.",
        "Em qualquer status da consulta, o médico com CRM cadastrado pode abrir o prontuário, clicar no ícone Rx e criar uma nova prescrição. Todos os itens serão gravados e impressos juntos.",
        "Na Prescrição, escolha a data editável, a especialidade e o tipo. Depois de salvar, use Imprimir com data ou Imprimir sem data. Ocultar a data no papel não altera o prontuário nem a auditoria.",
        "Para unificar receitas salvas, marque duas ou mais prescrições, escolha os medicamentos e clique em Reunir em nova receita. Uma nova prescrição consolidada será criada sem alterar as originais.",
        "O médico atual pode reutilizar medicamentos de prescrições anteriores do paciente, inclusive documentos emitidos por outro médico, para preparar uma nova receita.",
        "Prescrições anteriores são imutáveis: não podem ser alteradas nem apagadas. Correções exigem uma nova prescrição, preservando o documento original para consulta e auditoria.",
        "Para solicitar procedimento, exame ou medicação, clique no ícone P/E, informe itens, quantidades e valores e envie à Enfermagem.",
        "Após concluir o registro clínico, clique em Salvar e finalizar atendimento; a evolução e a finalização serão gravadas na mesma operação.",
        "Para imprimir, marque as evoluções desejadas e clique em Imprimir.",
    ], ["O perfil Usuário não acessa prontuários; profissionais restritos veem somente registros autorizados.", "Na revisão 345, o médico com CRM cria nova prescrição em qualquer status e pode reutilizar medicamentos do histórico.", "Prescrições emitidas são imutáveis e não podem ser apagadas ou alteradas por outro médico.", "Receitas podem ser consolidadas sem alterar as originais; mudanças autorizadas ficam na auditoria.", "Atendimentos finalizados não retornam a Confirmar Presença nem ao Check-in."]),
    ("9", "Agenda do Dia", "Recepção, Gerente e Administrador", [
        "Clique em Editar na linha da consulta para abrir o formulário preenchido com os dados daquele agendamento.",
        "Selecione o profissional e a data.",
        "Para uma visão consolidada, escolha Todos os profissionais e consulte todas as agendas ativas no dia ou período selecionado.",
        "Use os indicadores para filtrar consultas, horários livres e bloqueios.",
        "Na aba Consulta por período, filtre por paciente, datas, status e Atendimento / Convênio; os filtros podem ser combinados.",
        "Em Atendimento / Convênio, escolha Particular, Todos os convênios ou um convênio específico.",
        "Marque as caixas dos horários livres ou bloqueados que deseja alterar.",
        "Use Selecionar todos os horários visíveis quando necessário.",
        "Clique em Bloquear/desbloquear agenda e confira o resultado.",
        "Nas consultas agendadas, use Marcar falta quando o paciente não comparecer.",
    ], ["A agenda mostra somente o horário inicial de cada consulta e não cria linhas para os minutos internos do atendimento.", "Consultas e retornos ocupam suas durações próprias; o próximo horário livre começa no término real do atendimento anterior.", "Na visão Todos os profissionais, selecione um profissional específico antes de bloquear, desbloquear ou consultar horários livres.", "Registros antigos sem convênio, modalidade, tipo ou valor são completados apenas para exibição, sem apagar os dados cadastrados.", "A Agenda do Dia não oferece exclusão de consulta.", "Marcar falta preserva o histórico e libera imediatamente o horário."]),
    ("10", "Bloquear e desbloquear agenda", "Recepção, Gerente e Administrador", [
        "Escolha o profissional e o tipo de bloqueio.",
        "Informe datas, horários, repetição, fuso e motivo.",
        "Confira os horários afetados e salve.",
        "Para liberar, escolha desbloqueio completo, período, dia, faixa ou horário específico.",
        "Informe o motivo do desbloqueio e confirme.",
    ], ["Os horários bloqueados seguem os intervalos configurados para as especialidades do profissional.", "O desbloqueio parcial preserva os demais horários.", "A auditoria registra responsável, data, motivo e intervalos alterados."]),
    ("11", "Retornos", "Recepção, Gerente e Administrador", [
        "Para solicitar retorno ou remarcação fora do prazo, a Recepção usa o menu de três pontinhos da consulta e informa a justificativa. Gerente, Master ou Administrador recebe a pendência em Notificações e avalia o pedido em Retornos. A decisão fica registrada na auditoria.",
        "Em Agendar retorno, escolha a data e o horário do dia seguinte à consulta até o 30º dia, contando o dia da consulta como o primeiro. O sistema mantém o profissional e a especialidade e exibe valor zero.",
        "Pesquise o paciente ou profissional e confira a consulta de origem.",
        "Clique em Agendar retorno.",
        "Mantenha profissional e especialidade da consulta de origem.",
        "Salve com valor de R$ 0,00 quando o retorno estiver elegível.",
    ], ["A regra padrão considera até 30 dias após a consulta finalizada e um retorno utilizado."]),
    ("12", "Histórico de atendimentos", "Conforme o perfil", [
        "Pesquise por nome, CPF, telefone, convênio ou tipo.",
        "Aplique filtros de data, profissional e especialidade.",
        "Alterne entre Consultas realizadas e Todos os registros.",
        "Selecione o paciente e use Nova consulta quando necessário.",
    ], None),
    ("13", "Financeiro e pendências", "Administrador e Gerente no Financeiro; Recepção nas Pendências", [
        "Confira consultas pagas, valores pendentes e repasses. O registro de repasse salva o total pago na competência por profissional e especialidade; não soma automaticamente ao valor anterior.",
        "No Financeiro, use as abas Visão geral, Produção médica, Repasses, Pendências, Convênios, Histórico de convênios e Movimentações.",
        "Agende pelo convênio Consultas Externas e siga confirmação, check-in, fila e finalização. A Dra. Danielle e a Dra. Juliana confirmam o valor e a forma de pagamento no check-in. O recibo fiscal aparece automaticamente em Financeiro, na aba Consultas externas. Para consultas finalizadas sem pagamento, use a pendência na mesma aba.",
        "Em Demonstrativo societário, escolha uma competência. No Fluxo de caixa, filtre os indicadores por grupo. Em Lançamentos, filtre por descrição, data, tipo ou sócio.",
        "Na aba Lançamentos, adicione receitas externas, despesas e aportes. Identifique o sócio no aporte e salve os valores.",
        "Confira os 15% de Juber e Alexandre sobre as consultas recebidas. A clínica usa a reserva de 30% para despesas antes de calcular o repasse disponível.",
        "A tabela exibe o valor apurado, o repasse disponível, o valor retido e a parcela do resultado após os repasses.",
        "Em Relatório médico de produção, escolha Dia, Mês, Ano ou Período e filtre por profissional e convênio.",
        "Confira atendimentos finalizados, produção bruta, valores recebidos e pendentes; imprima, salve em PDF ou exporte em CSV.",
        "Em Pendências de Pagamento, selecione a forma correta e registre a quitação.",
        "Em Financeiro → Convênios, emita pela competência anterior. Registre a baixa após o recebimento.",
        "Reimprima pelo convênio e competência. A emissão original, os itens e o total ficam gravados.",
        "Concilie baixas legadas e divergências de itens com os comprovantes.",
        "Na alta, emita a nota com consulta, medicações e procedimentos; receba ou envie os valores ao faturamento do convênio.",
    ], ["Sindi-Asseio e os demais convênios com faturamento mensal são controlados por fatura, não como pendência individual.", "O relatório médico considera somente atendimentos finalizados e mantém os períodos sem produção com totais zerados."]),
    ("14", "Procedimentos e Exames", "Médicos, Recepção, Auxiliar de Enfermagem, Farmácia, Gerente e Administrador", [
        "No prontuário, o médico usa P/E para registrar procedimento, exame ou medicação com quantidade e valor.",
        "Com pedido médico externo, a Recepção registra os itens, recebe ou fatura, emite a nota e encaminha à Enfermagem.",
        "A Enfermagem abre Procedimentos e Exames, seleciona os materiais e solicita a liberação à Farmácia.",
        "A Farmácia confere o saldo e libera ou recusa os materiais dentro do pedido clínico.",
        "Depois da execução, a Enfermagem registra o consumo; o excedente retorna ao estoque.",
        "Na alta, a Recepção emite a nota com consulta, procedimentos, exames e medicações.",
    ], ["Pedidos clínicos exibem somente materiais vinculados à Farmácia.", "O Almoxarifado não acessa prontuários nem pedidos clínicos.", "Solicitação, liberação, consumo e cobrança ficam vinculados ao login."]),
    ("15", "Farmácia e Almoxarifado - Estoque de Materiais", "Farmácia, Almoxarifado, Gerente e Administrador", [
        "Abra Estoque de Materiais e selecione Farmácia, Almoxarifado ou Todos, conforme seu perfil.",
        "Cadastre o setor responsável obrigatório, código, descrição, categoria, unidade, fornecedor, lote, validade e localização.",
        "Em Medicamento da Farmácia, marque Medicamento gratuito quando não houver cobrança; custo e saldo continuam controlados e a venda fica zerada.",
        "Use as áreas separadas Estoque padrão e Medicamentos gratuitos, com métricas, reposição e listagens próprias.",
        "Informe obrigatoriamente custo de compra e preço de venda; o sistema calcula margem e valor do saldo.",
        "Defina o estoque mínimo para receber alerta e sugestão de compra específica daquele setor.",
        "Registre entradas, saídas e ajustes com quantidade, custo unitário, destino, responsável e referência.",
        "Na nova compra de item já cadastrado, use Repor ou informe o mesmo código e a quantidade; o sistema soma ao saldo existente sem criar outro cadastro ou pedido.",
        "Para alterar custo ou venda, clique em Ajustar preços, informe os novos valores e descreva obrigatoriamente o motivo.",
        "Confira no Histórico de ajustes os valores anterior e novo, saldo, responsável e impactos financeiros calculados.",
        "Para excluir um material incorreto ou duplicado, zere o saldo, encerre pedidos em aberto e confirme Excluir.",
        "A Farmácia vê apenas seu estoque; o Almoxarifado vê o próprio; Gerência e Administração consultam os dois.",
        "Não misture, no mesmo pedido interno, itens pertencentes a setores diferentes.",
        "Gerência e Administração podem reclassificar o setor responsável na lista de materiais.",
    ], ["Farmácia e Almoxarifado permanecem separados.", "A reposição calcula custo médio ponderado.", "Ajustes de preço ou gratuidade preservam o histórico e o responsável.", "Medicamentos gratuitos mantêm custo e saldo, sem valor potencial de venda.", "A exclusão preserva movimentações e auditorias; saldo e pedidos abertos impedem excluir.", "A venda não pode ficar abaixo do custo, salvo medicamento gratuito."]),
    ("16", "Almoxarifado - Mapa de Carga", "Almoxarifado, Gerente e Administrador", [
        "Abra Almoxarifado e selecione Mapa de Carga.",
        "Cadastre patrimônio, descrição, categoria, marca, modelo, série, data e valor de aquisição.",
        "Vincule o bem à localização e ao responsável pela carga.",
        "Atualize o estado de conservação e a situação do bem.",
        "Use Em manutenção para indisponibilidade temporária e Baixado no fim do ciclo patrimonial.",
        "Use Excluir somente para cadastro incorreto ou duplicado; no desfazimento patrimonial normal, mantenha o bem como Baixado.",
        "Imprima o relatório para conferência física por setor e responsável.",
    ], ["Mapa de Carga é independente do Estoque de Materiais.", "A baixa preserva o registro e retira o bem do total ativo.", "A exclusão confirmada fica registrada na Auditoria.", "Móveis clínicos e administrativos devem receber patrimônio."]),
    ("17", "Perfil e estatísticas de Marketing", "Marketing, Gerente e Administrador", [
        "O Administrador abre Usuários e escolhe Marketing no Perfil de acesso.",
        "Ao entrar, Marketing é direcionado diretamente para as estatísticas de origem dos pacientes.",
        "Confira pacientes cadastrados, origem informada, não informada, principal canal e distribuição por origem.",
        "Analise por especialidade: marcações, comparecimentos, faltas, desmarcações, atendimentos em aberto, retornos, particulares e convênios.",
        "Use as taxas de comparecimento, ausência e cancelamento para orientar campanhas e lembretes.",
        "Em Período do relatório, escolha Todo o histórico, Por dia, Por mês, Por ano ou Período personalizado e clique em Aplicar período.",
        "No filtro Origem — Como conheceu a clínica, escolha Todas as origens ou um canal específico e clique em Aplicar filtros.",
        "Use Exportar CSV para baixar somente os dados consolidados do período e da origem selecionados.",
        "Use Imprimir relatório quando precisar apresentar os indicadores.",
        "Para alterar a lista, solicite ao Administrador que abra Configurações e Como conheceu a clínica?.",
    ], ["Marketing não acessa nomes, CPF, telefone, agenda individual, prontuários, financeiro, usuários, configurações ou o Manual do Sistema.", "O servidor envia somente dados agregados e bloqueia qualquer tentativa de alteração."]),
    ("18", "Configurações gerais", "Administrador", [
        "Cadastre profissionais e alinhe categoria, especialidades e e-mail.",
        "Defina início, término, duração da consulta e duração do retorno por especialidade.",
        "Ative somente especialidades, convênios, tipos, modalidades e pagamentos em uso.",
        "Abra Como conheceu a clínica? para adicionar, editar, ativar ou inativar as opções exibidas no cadastro do paciente.",
        "Em Convênios, informe o nome e escolha Pagamento na recepção ou Faturamento mensal, como no Sindi-Asseio.",
        "Em Valores e descontos, informe Vigente a partir de. A data da consulta determina a regra aplicada.",
        "Configure taxas e repasses.",
        "Salve e valide o reflexo nos novos agendamentos.",
    ], ["A marcação mostra somente horários válidos, sem grade genérica de cinco em cinco minutos.", "Consulta às 08:00 por 30 minutos libera 08:30; retorno às 08:30 por 20 minutos libera 08:50."]),
    ("19", "Estatísticas das consultas", "Administrador", [
        "Abra Configurações e selecione Estatísticas das consultas.",
        "Defina período, profissional, especialidade, convênio e status.",
        "Analise consultas, pacientes, atendimentos, faltas, cancelamentos e taxas.",
        "Confira valores previstos, recebidos, pendentes e ticket médio.",
        "Use as distribuições, a tabela detalhada e a impressão do relatório.",
    ], None),
    ("20", "Usuários, perfis e senhas", "Master, Administrador e Gerente conforme permissão", [
        "O perfil Master acessa todos os módulos e pode alterar evoluções clínicas de outros profissionais, com registro na auditoria.",
        "O Gerente pode consultar a lista e conferir perfis, sem alterar acessos.",
        "Como Administrador, cadastre nome, e-mail e selecione o Perfil de acesso.",
        "Escolha Marketing para quem deverá consultar exclusivamente os indicadores agregados de origem dos pacientes.",
        "Para materiais, escolha Auxiliar de Enfermagem, Farmácia ou Almoxarifado; as opções aparecem diretamente no cadastro e na lista de usuários.",
        "Copie a senha provisória e entregue-a com segurança; o usuário deverá trocá-la no primeiro acesso.",
        "Durante a gravação, os campos e o botão ficam bloqueados imediatamente para impedir envio duplicado; falhas exibem orientação específica ou protocolo para suporte.",
        "O sistema não envia a senha por e-mail. O Administrador deve copiar a senha provisória na janela de exibição única e entregá-la ao usuário por meio seguro.",
        "Se o usuário esquecer a senha, deverá solicitar ao Administrador uma redefinição; a nova senha provisória será exibida somente na tela administrativa.",
        "Como Administrador, edite o perfil, inative o acesso ou redefina a senha quando necessário.",
    ], ["Os perfis operacionais ficam vinculados ao login e não dependem de cadastro profissional separado."]),
    ("21", "Auditoria", "Administrador", [
        "Selecione a subpasta desejada.",
        "Consulte data, horário, ação, detalhe e responsável.",
        "Use as pastas de prontuários, agenda, financeiro, pacientes, usuários e exclusões.",
        "Gere o relatório quando precisar revisar uma ocorrência.",
    ], ["Os registros são cronológicos e não devem ser editados."]),
    ("22", "Backup do banco de dados", "Administrador", [
        "Abra Configurações e selecione Backup do banco de dados.",
        "Leia o aviso de confidencialidade e clique em Gerar e baixar backup.",
        "Copie a senha aleatória exibida somente após a geração e guarde-a separadamente do arquivo.",
        "Use 7-Zip ou WinRAR, informe a senha para extrair e repita a mesma senha ao abrir a planilha no Excel.",
        "Registre a data e mantenha uma rotina periódica de cópias.",
    ], ["Somente o administrador autenticado pode gerar o arquivo.", "O ZIP e a planilha interna são criptografados com a mesma senha única.", "A senha não é fixa, não fica registrada neste Manual e não pode ser recuperada depois de ocultada."]),
    ("22", "Canal de privacidade", "Administrador; canal público para titulares", [
        "O titular acessa /privacidade, escolhe o pedido e recebe um protocolo.",
        "O formulário orienta a não enviar diagnóstico, senha, laudo ou documento.",
        "Como Administrador, abra Configurações e selecione Canal de privacidade.",
        "Confirme a identidade antes de fornecer cópias, corrigir ou eliminar informações.",
        "Atualize o andamento para Recebida, Em análise, Concluída ou Arquivada.",
        "Consulte o Plano de adequação à LGPD em PDF disponível no sistema.",
    ], ["Pedidos de eliminação dependem das obrigações legais aplicáveis aos registros de saúde.", "As mensagens ficam disponíveis somente ao Administrador autenticado."]),
]


story = []

cover = Table([[[
    p("VIVACLIN <font color='#FF7442'>SAÚDE</font>", ParagraphStyle("Brand", parent=base, fontName="DejaVu-Bold", fontSize=15, textColor=colors.white)),
    Spacer(1, 24 * mm),
    p("MANUAL PARA OPERADORES", ParagraphStyle("CoverEye", parent=eyebrow, textColor=colors.HexColor("#FF9C78"))),
    p("Manual completo do sistema", cover_title),
    p("Versão 9.6.0 - revisão 960", ParagraphStyle("Version", parent=cover_title, fontSize=19, leading=24, textColor=colors.HexColor("#FF8A62"))),
    Spacer(1, 7 * mm),
    p("Orientações atualizadas sobre o Portal do Paciente, confirmação por e-mail e demais fluxos operacionais.", cover_text),
    Spacer(1, 31 * mm),
    p("ATUALIZADO EM 11 DE DEZEMBRO DE 2026", ParagraphStyle("CoverTag", parent=base, fontName="DejaVu-Bold", fontSize=8, textColor=colors.white)),
]]], colWidths=[A4[0] - 36 * mm], rowHeights=[A4[1] - 60 * mm])
cover.setStyle(TableStyle([
    ("BACKGROUND", (0, 0), (-1, -1), NAVY),
    ("LEFTPADDING", (0, 0), (-1, -1), 18 * mm),
    ("RIGHTPADDING", (0, 0), (-1, -1), 18 * mm),
    ("TOPPADDING", (0, 0), (-1, -1), 18 * mm),
    ("BOTTOMPADDING", (0, 0), (-1, -1), 18 * mm),
    ("VALIGN", (0, 0), (-1, -1), "TOP"),
]))
story.append(cover)
story.append(Spacer(1, 4 * mm))
story.append(Table([[p("Documento de circulação interna", small), p("Vivaclin Saúde", ParagraphStyle("RightSmall", parent=small, alignment=2))]], colWidths=[83.5 * mm, 83.5 * mm]))
story.append(PageBreak())

story.append(p("NAVEGAÇÃO DO DOCUMENTO", eyebrow))
story.append(p("Sumário", section_title))
story.append(p("Consulte os capítulos abaixo ou use o manual hospedado no sistema para pesquisar e abrir um assunto diretamente."))
story.append(Spacer(1, 3 * mm))

chapter_pages = {
    "1": 5, "2": 5, "3": 6, "4": 6, "5": 7, "6": 7, "7": 8,
    "8": 8, "9": 9, "10": 9, "11": 10, "12": 10, "13": 10,
    "14": 11, "15": 12, "16": 13, "17": 13, "18": 14, "19": 14, "20": 14,
    "21": 15, "22": 15,
}
toc_rows = [
    [p("SEÇÃO", ParagraphStyle("TocHeader", parent=small, fontName="DejaVu-Bold", textColor=colors.white)), p("PÁGINA", ParagraphStyle("TocPageHeader", parent=small, fontName="DejaVu-Bold", textColor=colors.white, alignment=2))],
    [p("Como utilizar este manual e acesso por perfil", base), p("3-4", ParagraphStyle("TocPageOverview", parent=base, alignment=2))],
]
for number, title_text, _audience, _steps, _notes in sections:
    toc_rows.append([
        p(f"<font color='#F4511E'><b>{number.zfill(2)}</b></font> &nbsp; {title_text}", base),
        p(str(chapter_pages[number]), ParagraphStyle(f"TocPage{number}", parent=base, alignment=2)),
    ])
toc_rows.append([p("Boas práticas e proteção dos dados", base), p("16", ParagraphStyle("TocPageEnd", parent=base, alignment=2))])

toc_table = Table(toc_rows, colWidths=[147 * mm, 20 * mm], repeatRows=1)
toc_table.setStyle(TableStyle([
    ("BACKGROUND", (0, 0), (-1, 0), NAVY),
    ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, PAPER]),
    ("BOX", (0, 0), (-1, -1), 0.7, LINE),
    ("LINEBELOW", (0, 1), (-1, -1), 0.35, LINE),
    ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
    ("LEFTPADDING", (0, 0), (-1, -1), 8),
    ("RIGHTPADDING", (0, 0), (-1, -1), 8),
    ("TOPPADDING", (0, 0), (-1, -1), 5.1),
    ("BOTTOMPADDING", (0, 0), (-1, -1), 5.1),
]))
story.append(toc_table)
story.append(PageBreak())

story.append(p("COMO UTILIZAR ESTE MANUAL", eyebrow))
story.append(p("Visão geral e fluxo obrigatório", section_title))
story.append(p("Este material reúne as rotinas da versão 9.6.0. Consulte a seção correspondente ao módulo e respeite as permissões atribuídas ao seu perfil."))
story.append(Spacer(1, 4 * mm))

workflow = Table([
    [p("1", center), p("Confirmar presença", chapter_title), p("Aguardando Chegar", chapter_title)],
    [p("2", center), p("Realizar check-in", chapter_title), p("Aguardando Atendimento", chapter_title)],
    [p("3", center), p("Iniciar consulta", chapter_title), p("Em atendimento", chapter_title)],
    [p("4", center), p("Finalizar pelo profissional", chapter_title), p("Atendido", chapter_title)],
], colWidths=[13 * mm, 73 * mm, 81 * mm], rowHeights=[13 * mm] * 4)
workflow.setStyle(TableStyle([
    ("BACKGROUND", (0, 0), (0, -1), ORANGE),
    ("TEXTCOLOR", (0, 0), (0, -1), colors.white),
    ("BACKGROUND", (1, 0), (-1, -1), PAPER),
    ("BOX", (0, 0), (-1, -1), 0.7, LINE),
    ("INNERGRID", (0, 0), (-1, -1), 0.5, LINE),
    ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
    ("LEFTPADDING", (1, 0), (-1, -1), 10),
]))
story.append(workflow)
story.append(Spacer(1, 5 * mm))
story.append(info_box("Regra essencial", "O profissional pode usar <b>Salvar e finalizar atendimento</b> para gravar a evolução e concluir a consulta na mesma operação. Não é necessário sair, reabrir ou editar novamente o prontuário para finalizar o paciente. Uma consulta finalizada não retorna para <b>Aguardando Chegar</b> nem reaparece no Check-in.", AMBER_LIGHT, AMBER))
story.append(Spacer(1, 3 * mm))
story.append(info_box("Falta, desmarcação e remarcação", "<b>Falta:</b> preserva o histórico e libera o horário. <b>Desmarcação:</b> registra se o pedido foi do paciente ou da clínica, libera o horário e permite nova marcação. <b>Remarcação:</b> transfere a consulta e mantém o histórico da alteração.", BLUE_LIGHT, BLUE))
story.append(PageBreak())

story.append(p("ACESSO POR PERFIL", eyebrow))
profile_data = [
    [p("Perfil", ParagraphStyle("Header", parent=chapter_title, textColor=colors.white)), p("Fila", ParagraphStyle("Header2", parent=chapter_title, textColor=colors.white)), p("Prontuário", ParagraphStyle("Header3", parent=chapter_title, textColor=colors.white)), p("Demais acessos", ParagraphStyle("Header4", parent=chapter_title, fontSize=10.5, leading=12, textColor=colors.white))],
    [p("Administrador", profile_name), p("Completa", small), p("Se autorizado pelo cadastro clínico", small), p("Integral", small)],
    [p("Gerente", profile_name), p("Completa", small), p("Conforme cadastro", small), p("Consulta usuários; sem Configurações e Auditoria", small)],
    [p("Usuário / Recepção", profile_name), p("Completa", small), p("Sem acesso", small), p("Marca consultas e retornos; sem alterar registros clínicos protegidos", small)],
    [p("Profissional", profile_name), p("Somente a própria agenda", small), p("Conforme vínculo", small), p("Sem acesso e sem busca global", small)],
    [p("Auxiliar de Enfermagem", profile_name), p("Não acessa", small), p("Sem acesso", small), p("Procedimentos e Exames: prepara e registra uso", small)],
    [p("Farmácia", profile_name), p("Não acessa", small), p("Sem acesso", small), p("Procedimentos e Exames e estoque exclusivo da Farmácia", small)],
    [p("Almoxarifado", profile_name), p("Não acessa", small), p("Sem acesso", small), p("Estoque de Materiais e Mapa de Carga", small)],
]
profile_table = Table(profile_data, colWidths=[38 * mm, 35 * mm, 58 * mm, 36 * mm], repeatRows=1)
profile_table.setStyle(TableStyle([
    ("BACKGROUND", (0, 0), (-1, 0), NAVY),
    ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, PAPER]),
    ("BOX", (0, 0), (-1, -1), 0.7, LINE),
    ("INNERGRID", (0, 0), (-1, -1), 0.5, LINE),
    ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
    ("LEFTPADDING", (0, 0), (-1, -1), 8),
    ("RIGHTPADDING", (0, 0), (-1, -1), 8),
    ("TOPPADDING", (0, 0), (-1, -1), 8),
    ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
]))
story.append(profile_table)
story.append(Spacer(1, 2 * mm))
story.append(p("<font color='#218965'><b>Fluxo validado:</b></font> a tela ativa usa a mesma política do menu; módulos sem permissão não permanecem abertos e usuários inativos ficam sem acesso funcional.", small))
story.append(PageBreak())

category_breaks = {
    "1": ("PRIMEIROS PASSOS", "Acesso e visão inicial"),
    "3": ("ATENDIMENTO", "Do cadastro à finalização da consulta"),
    "9": ("GESTÃO OPERACIONAL", "Agenda, histórico e financeiro"),
    "15": ("ADMINISTRAÇÃO", "Configurações, segurança e controle"),
}

for number, title_text, audience, steps, notes in sections:
    if number in category_breaks:
        if number != "1":
            story.append(PageBreak())
        category_name, category_title = category_breaks[number]
        story.append(p(category_name, eyebrow))
        story.append(p(category_title, section_title))
    story.append(chapter(number, title_text, audience, steps, notes))

story.append(PageBreak())
story.append(p("BOAS PRÁTICAS", eyebrow))
story.append(p("Proteção dos dados e registro de ocorrências", section_title))
story.append(info_box("Segurança", "Use somente seu acesso, mantenha a senha em sigilo e não compartilhe prontuários, relatórios ou backups por canais não autorizados.", GREEN_LIGHT, GREEN))
story.append(Spacer(1, 5 * mm))
for item in [
    "Tentativas excessivas de login e de envio nos formulários públicos são temporariamente bloqueadas.",
    "As revisões 321 a 328 reforçam segurança, senha provisória, privilégios Supabase, migrações compatíveis, versão 3.2 e perfil Marketing. A revisão 329 adiciona reposição no mesmo cadastro e exclusão controlada no estoque e no mapa de carga. A revisão 330 identifica a versão 3.3 e adiciona ajuste de preços com justificativa, histórico e métricas de impacto financeiro. A revisão 331 adiciona filtros combináveis de status e Atendimento / Convênio na Agenda do Dia. A revisão 332 corrige a abertura da Agenda do Dia, Consultas, Histórico e Pendências de Pagamento quando existem registros antigos sem campos recentes. A revisão 333 acrescenta a seleção Todos os profissionais para a consulta consolidada da agenda. A revisão 334 adiciona o filtro por origem no painel de Marketing. A revisão 335 acrescenta geração, armazenamento e impressão de prescrição médica no prontuário durante o atendimento. A revisão 336 adiciona o acesso médico sem senha exclusivamente na prévia privada. A revisão 337 corrige a tipagem estrita dos mapas de pacientes usados no painel de Marketing e restaura a compilação completa na Vercel, sem alterar os dados cadastrados. A revisão 338 recupera a identificação médica em cadastros profissionais antigos, libera o início do atendimento para o médico responsável e abre automaticamente o prontuário após a confirmação no banco. A revisão 339 fortalece a homologação local e privada, preserva os profissionais essenciais quando a base de teste está vazia ou incompleta e valida a abertura dos módulos novos sem alterar a produção. A revisão 340 transfere a abertura da prescrição médica para o ícone Rx da barra de ferramentas e apresenta o formulário com medicamentos e notas na própria tela do prontuário. A revisão 341 permite reunir vários medicamentos da mesma consulta em uma única prescrição antes do salvamento e da impressão. A revisão 342 impede que atendimentos finalizados retornem a etapas anteriores e adiciona a unificação seletiva de prescrições já salvas em uma nova receita. A revisão 343 padroniza o cabeçalho do receituário impresso conforme a identidade visual da clínica. A revisão 344 identifica a entrega como versão 3.4. A revisão 345 corrige a abertura direcionada do prontuário, libera novas prescrições em qualquer status, preserva documentos anteriores e adiciona o perfil Médico Administrador à homologação. A revisão 350 identifica a versão 3.5 e isola cada módulo para impedir a permanência de listas ou atalhos do prontuário após a navegação. A revisão 351 ajusta a identificação visual do prontuário aberto de Perfil para Paciente.",
    "A revisão 352 força a substituição completa da lista de prontuários pela tela exclusiva do paciente selecionado, impedindo que cartões de outros pacientes permaneçam visíveis no perfil Administrador/Médico.",
    "A revisão 353 acrescenta a Especialidade de Atuação ao cadastro profissional e atualiza o receituário com nome completo, CRM, especialidade cadastrada, telefone da clínica e endereço no rodapé, sem bloco de assinatura nominal.",
    "A revisão 354 cria, dentro do módulo de Prescrição, um cadastro de especialidades próprio para cada médico, com seleção e reutilização nas receitas futuras, sem alterar prescrições anteriores.",
    "A revisão 355 diferencia receita comum e medicamento controlado; nas controladas, grava o endereço vigente do paciente e o imprime logo abaixo do CPF.",
    "A revisão 356 impede a impressão de prescrição antes da montagem do receituário, alinha a identificação do profissional à esquerda e acrescenta à Farmácia o controle de medicamentos gratuitos, sem cobrança ao paciente.",
    "A revisão 357 torna editável a data da nova prescrição, preserva o horário real para auditoria e separa o estoque padrão dos medicamentos gratuitos da Farmácia.",
    "A revisão 358 permite imprimir cada prescrição com data ou sem data, sem alterar o registro clínico preservado no prontuário e na auditoria.",
    "A impressão A4 vertical mostra o número da página e o período à esquerda, com as duas datas, e identifica o médico em caixa alta, com CRM e CPF. Cada paciente recebe um número de registro permanente, inclusive os cadastros anteriores. O relatório exibe esse número na tela, na impressão e no CSV. A tabela inclui registro do paciente, convênio, procedimento, quantidade e valor de repasse. Após a lista, aparecem o total de pacientes e o valor total. No fim da página ficam a emissão, o espaço para carimbo e assinatura, o endereço e o telefone da clínica.",
    "A revisão 359 acrescenta ao Financeiro o relatório médico de produção por dia, mês, ano e período personalizado, com filtros, totais, impressão em PDF e exportação CSV.",
    "Para médicos, o número do CRM é obrigatório no cadastro profissional.",
    "O canal de privacidade continua disponível em /privacidade e, para o Administrador, em Configurações.",
    "Após a troca de senha, as sessões anteriores são encerradas e uma nova sessão é criada.",
    "O servidor valida o perfil antes de aceitar alterações, mesmo quando uma tela é acessada fora do menu.",
    "Confirme paciente, profissional, data e horário antes de salvar.",
    "Registre a forma de pagamento correta e valide a mudança de status.",
    "Ao identificar erro, anote a tela, o usuário, o perfil, a data, o horário e a ação realizada.",
    "Mantenha o cadastro profissional alinhado ao perfil de acesso.",
    "Faça backups periódicos, guarde a senha única separadamente e teste a restauração em local seguro.",
]:
    story.append(p(f"<font color='#218965'><b>✓</b></font> {item}", step_style))
story.append(Spacer(1, 2 * mm))
story.append(info_box("Atualização técnica 9.5.5", "A versão candidata reduz gravações repetidas e respostas desnecessárias do banco. As rotinas operacionais permanecem as mesmas. A equipe deve conferir a confirmação de salvamento, atualizar a tela se houver conflito e comunicar falhas ao administrador. Implantação somente após homologação.", BLUE_LIGHT, BLUE))
story.append(info_box("Versão do documento", "Manual completo do Sistema Vivaclin Saúde - versão 9.6.0, revisão 960 - 11 de dezembro de 2026. A impressão A4 vertical mostra o número da página e o período à esquerda, com as duas datas, e identifica o médico em caixa alta, com CRM e CPF. Cada paciente recebe um número de registro permanente, inclusive os cadastros anteriores. O relatório exibe esse número na tela, na impressão e no CSV. A tabela inclui registro do paciente, convênio, procedimento, quantidade e valor de repasse. Após a lista, aparecem o total de pacientes e o valor total. No fim da página ficam a emissão, o espaço para carimbo e assinatura, o endereço e o telefone da clínica.", BLUE_LIGHT, BLUE))

OUTPUT.parent.mkdir(parents=True, exist_ok=True)
doc = ManualDocument(
    str(OUTPUT),
    pagesize=A4,
    leftMargin=21 * mm,
    rightMargin=21 * mm,
    topMargin=20 * mm,
    bottomMargin=19 * mm,
    title="Manual completo do Sistema Vivaclin Saúde - versão 9.6.0 - revisão 960",
    author="Vivaclin Saúde",
    subject="Manual de orientação para operadores do sistema",
)
doc.build(story)
print(OUTPUT)
