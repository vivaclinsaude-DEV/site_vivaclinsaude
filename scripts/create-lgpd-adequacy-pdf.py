from pathlib import Path

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT, TA_RIGHT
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
OUTPUT = ROOT / "public" / "plano-adequacao-lgpd-vivaclin.pdf"

FONT_REGULAR = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
FONT_BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
pdfmetrics.registerFont(TTFont("DejaVu", FONT_REGULAR))
pdfmetrics.registerFont(TTFont("DejaVu-Bold", FONT_BOLD))

NAVY = colors.HexColor("#172D3A")
INK = colors.HexColor("#2B4350")
MUTED = colors.HexColor("#687D84")
ORANGE = colors.HexColor("#F4511E")
GREEN = colors.HexColor("#258B69")
PALE_GREEN = colors.HexColor("#EAF7F1")
PALE_ORANGE = colors.HexColor("#FFF2EC")
PALE_BLUE = colors.HexColor("#EEF6F8")
LINE = colors.HexColor("#D8E3E2")
PAPER = colors.HexColor("#F7FAF9")

styles = getSampleStyleSheet()
body = ParagraphStyle(
    "Body", parent=styles["BodyText"], fontName="DejaVu", fontSize=8.5,
    leading=13.2, textColor=INK, spaceAfter=5,
)
small = ParagraphStyle(
    "Small", parent=body, fontSize=7.2, leading=10.5, textColor=MUTED,
)
eyebrow = ParagraphStyle(
    "Eyebrow", parent=body, fontName="DejaVu-Bold", fontSize=7.2,
    leading=9, textColor=ORANGE, spaceAfter=5,
)
title = ParagraphStyle(
    "Title", parent=body, fontName="DejaVu-Bold", fontSize=23,
    leading=27, textColor=NAVY, spaceAfter=8,
)
section_title = ParagraphStyle(
    "SectionTitle", parent=body, fontName="DejaVu-Bold", fontSize=16,
    leading=20, textColor=NAVY, spaceAfter=8,
)
sub_title = ParagraphStyle(
    "SubTitle", parent=body, fontName="DejaVu-Bold", fontSize=10.5,
    leading=13, textColor=INK, spaceBefore=3, spaceAfter=4,
)
table_head = ParagraphStyle(
    "TableHead", parent=small, fontName="DejaVu-Bold", textColor=colors.white,
)


def p(text, style=body):
    return Paragraph(text, style)


def bullets(items, color=GREEN):
    story = []
    for item in items:
        story.append(Table(
            [[p("●", ParagraphStyle("Dot", parent=small, textColor=color, fontSize=6)), p(item, body)]],
            colWidths=[5 * mm, 157 * mm],
            style=[("VALIGN", (0, 0), (-1, -1), "TOP"), ("LEFTPADDING", (0, 0), (-1, -1), 0), ("RIGHTPADDING", (0, 0), (-1, -1), 2), ("TOPPADDING", (0, 0), (-1, -1), 1), ("BOTTOMPADDING", (0, 0), (-1, -1), 2)],
        ))
    return story


def callout(label, text, background=PALE_GREEN, accent=GREEN):
    box = Table([[p(label, ParagraphStyle("CallLabel", parent=small, fontName="DejaVu-Bold", textColor=accent)), p(text, body)]], colWidths=[36 * mm, 126 * mm])
    box.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), background),
        ("BOX", (0, 0), (-1, -1), 0.6, accent),
        ("LINEBEFORE", (0, 0), (0, -1), 3, accent),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 9),
        ("RIGHTPADDING", (0, 0), (-1, -1), 9),
        ("TOPPADDING", (0, 0), (-1, -1), 9),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 9),
    ]))
    return box


def data_table(headers, rows, widths):
    content = [[p(header, table_head) for header in headers]]
    content += [[p(str(cell), small) for cell in row] for row in rows]
    table = Table(content, colWidths=widths, repeatRows=1)
    table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), NAVY),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, PAPER]),
        ("BOX", (0, 0), (-1, -1), 0.6, LINE),
        ("INNERGRID", (0, 0), (-1, -1), 0.35, LINE),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 7),
        ("RIGHTPADDING", (0, 0), (-1, -1), 7),
        ("TOPPADDING", (0, 0), (-1, -1), 7),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
    ]))
    return table


class PlanDocument(BaseDocTemplate):
    def __init__(self, filename):
        super().__init__(
            filename, pagesize=A4, leftMargin=21 * mm, rightMargin=21 * mm,
            topMargin=20 * mm, bottomMargin=18 * mm,
            title="Plano de adequação à LGPD - Vivaclin Saúde",
            author="Vivaclin Saúde",
            subject="Plano de governança, privacidade e segurança da informação",
        )
        frame = Frame(self.leftMargin, self.bottomMargin, self.width, self.height, id="main")
        self.addPageTemplates(PageTemplate(id="content", frames=[frame], onPage=self.header_footer))

    def header_footer(self, canvas, doc):
        if doc.page == 1:
            return
        canvas.saveState()
        canvas.setStrokeColor(LINE)
        canvas.line(21 * mm, A4[1] - 13 * mm, A4[0] - 21 * mm, A4[1] - 13 * mm)
        canvas.setFont("DejaVu-Bold", 6.8)
        canvas.setFillColor(NAVY)
        canvas.drawString(21 * mm, A4[1] - 10 * mm, "VIVACLIN SAÚDE  |  PLANO DE ADEQUAÇÃO À LGPD")
        canvas.setFont("DejaVu", 6.5)
        canvas.setFillColor(MUTED)
        canvas.drawRightString(A4[0] - 21 * mm, 10 * mm, f"12 de agosto de 2026  |  {doc.page}")
        canvas.restoreState()


story = []

# Capa
cover = Table([[[
    p("VIVACLIN <font color='#FF8257'>SAÚDE</font>", ParagraphStyle("CoverBrand", parent=body, fontName="DejaVu-Bold", fontSize=14, textColor=colors.white)),
    Spacer(1, 25 * mm),
    p("PRIVACIDADE E SEGURANÇA", ParagraphStyle("CoverEye", parent=eyebrow, textColor=colors.HexColor("#FF9D7A"))),
    p("Plano de adequação à LGPD", ParagraphStyle("CoverTitle", parent=title, fontSize=29, leading=34, textColor=colors.white)),
    p("Governança, direitos dos titulares, segurança da informação, resposta a incidentes e roteiro de execução para a Vivaclin Saúde.", ParagraphStyle("CoverText", parent=body, fontSize=11, leading=17, textColor=colors.HexColor("#D8E4E7"))),
    Spacer(1, 27 * mm),
    p("VERSÃO 1.0  •  12 DE AGOSTO DE 2026", ParagraphStyle("CoverTag", parent=small, fontName="DejaVu-Bold", textColor=colors.white)),
]]], colWidths=[A4[0] - 42 * mm], rowHeights=[A4[1] - 68 * mm])
cover.setStyle(TableStyle([
    ("BACKGROUND", (0, 0), (-1, -1), NAVY),
    ("VALIGN", (0, 0), (-1, -1), "TOP"),
    ("LEFTPADDING", (0, 0), (-1, -1), 18 * mm),
    ("RIGHTPADDING", (0, 0), (-1, -1), 18 * mm),
    ("TOPPADDING", (0, 0), (-1, -1), 18 * mm),
    ("BOTTOMPADDING", (0, 0), (-1, -1), 18 * mm),
]))
story += [cover, Spacer(1, 4 * mm), p("Documento de orientação gerencial - revisão jurídica especializada recomendada", small), PageBreak()]

# 2 - Visão executiva
story += [p("01  |  VISÃO EXECUTIVA", eyebrow), p("O que significa estar adequado", section_title)]
story += [p("Adequação à LGPD não é um selo único nem uma tarefa que termina. É um programa contínuo que combina base legal, transparência, controles técnicos, documentação, treinamento e capacidade de demonstrar as decisões tomadas.")]
story += [callout("Ponto de partida", "Dados de saúde são <b>dados pessoais sensíveis</b>. O sistema deve aplicar necessidade, acesso mínimo, rastreabilidade e proteção reforçada em toda a jornada - da coleta ao descarte.", PALE_ORANGE, ORANGE), Spacer(1, 5 * mm)]
story += [p("Prioridades imediatas", sub_title)]
story += bullets([
    "Nomear formalmente o responsável por privacidade e publicar um canal de atendimento aos titulares.",
    "Inventariar dados, finalidades, fluxos, compartilhamentos, prazos de retenção e bases legais.",
    "Remover segredos fixos, revisar permissões e registrar acessos e alterações relevantes.",
    "Formalizar resposta a incidentes, contratos com fornecedores e rotina de revisão periódica.",
    "Manter evidências: políticas aprovadas, treinamentos, testes de restauração, decisões e relatórios.",
])
story += [Spacer(1, 4 * mm), data_table(
    ["Princípio", "Aplicação na clínica", "Evidência esperada"],
    [
        ["Finalidade e adequação", "Usar dados somente para objetivos assistenciais, administrativos e legais definidos.", "Avisos, contratos e registro das operações."],
        ["Necessidade", "Coletar apenas o indispensável para cada processo.", "Formulários e campos revisados."],
        ["Segurança e prevenção", "Aplicar controles proporcionais ao risco de dados de saúde.", "Acessos, logs, backups e testes."],
        ["Transparência", "Explicar o tratamento em linguagem acessível.", "Aviso de privacidade e canal ativo."],
        ["Responsabilização", "Conseguir demonstrar medidas adotadas e decisões.", "Políticas, atas, ROPA, RIPD e auditorias."],
    ], [34 * mm, 72 * mm, 56 * mm]
), PageBreak()]

# 3 - Governança
story += [p("02  |  GOVERNANÇA", eyebrow), p("Papéis, documentos e decisões", section_title)]
story += [data_table(
    ["Responsável", "Responsabilidade principal", "Rotina mínima"],
    [
        ["Direção / Controlador", "Define finalidades, aprova riscos, orçamento e políticas.", "Revisão trimestral e aceite de riscos."],
        ["Encarregado / ponto de contato", "Recebe titulares e ANPD, orienta equipes e acompanha o programa.", "Triagem contínua e relatório mensal."],
        ["Administrador do sistema", "Perfis, acessos, backups, auditoria e resposta técnica.", "Revisão mensal de acessos e alertas."],
        ["Profissionais e recepção", "Uso correto, sigilo, qualidade e comunicação de incidentes.", "Treinamento anual e reciclagem."],
        ["Operadores / fornecedores", "Tratam dados conforme contrato e instruções documentadas.", "Avaliação antes da contratação e anual."],
    ], [34 * mm, 73 * mm, 55 * mm]
), Spacer(1, 6 * mm)]
story += [p("Documentos obrigatórios ou essenciais", sub_title)]
story += bullets([
    "Inventário de dados e Registro das Operações de Tratamento (ROPA), com finalidade, categoria de titular, base legal, retenção, compartilhamentos e controles.",
    "Avisos de privacidade para pacientes, colaboradores, candidatos, fornecedores e o canal de privacidade.",
    "Política de segurança da informação, controle de acesso, backup, descarte, uso aceitável e trabalho remoto.",
    "Relatório de Impacto à Proteção de Dados Pessoais (RIPD) para tratamentos de maior risco, especialmente prontuários e integrações.",
    "Plano de resposta a incidentes, matriz de severidade, contatos, registros de decisão e modelo de comunicação.",
    "Política de retenção e descarte alinhada a obrigações sanitárias, civis, fiscais, trabalhistas e profissionais.",
])
story += [callout("Atenção", "Consentimento não deve ser escolhido automaticamente. Para cada operação, documente a base legal adequada; em saúde podem existir hipóteses específicas como tutela da saúde, obrigação legal e exercício regular de direitos.", PALE_ORANGE, ORANGE), PageBreak()]

# 4 - Direitos e canal
story += [p("03  |  TITULARES", eyebrow), p("Canal de privacidade e atendimento de direitos", section_title)]
story += [p("O site passa a oferecer um canal público em <b>/privacidade</b>. Cada solicitação recebe protocolo, data e status; somente o Administrador autenticado consulta o conteúdo e atualiza o andamento.")]
story += [Spacer(1, 4 * mm), data_table(
    ["Etapa", "Ação", "Controle"],
    [
        ["Recebimento", "Registrar pedido, contato e protocolo.", "Evitar coleta de diagnóstico, senha ou documento no formulário."],
        ["Identificação", "Confirmar que o solicitante é o titular ou representante legítimo.", "Usar canal seguro e proporcional ao risco."],
        ["Localização", "Pesquisar sistemas, arquivos, e-mails e fornecedores relevantes.", "Registrar fontes consultadas e responsáveis."],
        ["Análise", "Verificar direito, exceções e obrigações de retenção.", "Submeter casos complexos ao jurídico/encarregado."],
        ["Resposta", "Responder de forma clara, segura e rastreável.", "Registrar conteúdo, data, responsável e comprovante."],
        ["Encerramento", "Concluir ou arquivar sem apagar a evidência necessária.", "Manter histórico mínimo de atendimento."],
    ], [26 * mm, 72 * mm, 64 * mm]
), Spacer(1, 5 * mm)]
story += [p("Direitos a operacionalizar", sub_title)]
story += bullets([
    "Confirmação da existência do tratamento e acesso aos dados.",
    "Correção de dados incompletos, inexatos ou desatualizados.",
    "Informações sobre uso, compartilhamento e consequências do tratamento.",
    "Anonimização, bloqueio ou eliminação quando cabíveis.",
    "Portabilidade, revogação do consentimento e oposição nos casos aplicáveis.",
])
story += [callout("Registros de saúde", "A eliminação não é automática. A Lei 13.787/2018 prevê prazo mínimo de <b>20 anos a partir do último registro</b> para prontuários em suporte de papel digitalizados e documentos eletrônicos, sem prejuízo de outras hipóteses de guarda.", PALE_BLUE, colors.HexColor("#277D9E")), PageBreak()]

# 5 - Segurança
story += [p("04  |  SEGURANÇA DA INFORMAÇÃO", eyebrow), p("Controles técnicos e proteção dos backups", section_title)]
story += [p("A infraestrutura em nuvem deve ser configurada e operada com controles de acesso, criptografia, monitoramento e evidências. A criptografia do provedor não substitui a gestão segura de usuários, endpoints e exportações.")]
story += [Spacer(1, 4 * mm), data_table(
    ["Camada", "Controle recomendado", "Critério de verificação"],
    [
        ["Identidade", "MFA para administradores, senha forte, bloqueio por tentativas e sessões limitadas.", "Testes trimestrais e lista de contas."],
        ["Autorização", "Menor privilégio por perfil e vínculo profissional; revisão de acessos.", "Matriz perfil x função e auditoria mensal."],
        ["Aplicação", "Validação de entrada, proteção contra abuso, dependências atualizadas e testes.", "Relatórios de testes e correções."],
        ["Banco", "TLS em trânsito, criptografia em repouso, chaves protegidas e acessos administrativos restritos.", "Configurações e logs do provedor."],
        ["Endpoints", "Disco criptografado, bloqueio de tela, atualizações, antimalware e inventário.", "Conformidade dos dispositivos."],
        ["Auditoria", "Logs de login, alterações, exportações, prontuários e ações administrativas.", "Retenção, alertas e revisão documentada."],
    ], [29 * mm, 81 * mm, 52 * mm]
), Spacer(1, 5 * mm)]
story += [p("Novo padrão de backup", sub_title)]
story += bullets([
    "Senha forte, aleatória e exclusiva para cada arquivo - nenhum segredo fixo no código ou no Manual.",
    "ZIP protegido com AES e planilha Excel interna também criptografada com a mesma senha única.",
    "Senha exibida somente após a geração, sem ser incluída no arquivo; guardar separadamente.",
    "Acesso exclusivo do Administrador autenticado, resposta sem cache e download com identificação do conteúdo.",
    "Regra 3-2-1, cópia externa segura, prazo de retenção definido e teste periódico de restauração.",
])
story += [callout("Limite importante", "Criptografia sem gestão de chaves, controle de acesso e teste de restauração não é suficiente. Se a senha for perdida, o backup deve ser gerado novamente; se for compartilhada com o arquivo, a proteção perde eficácia.", PALE_ORANGE, ORANGE), PageBreak()]

# 6 - Incidentes e terceiros
story += [p("05  |  INCIDENTES E TERCEIROS", eyebrow), p("Resposta, comunicação e cadeia de fornecedores", section_title)]
story += [p("A Resolução CD/ANPD nº 15/2024 disciplina a comunicação de incidente que possa acarretar risco ou dano relevante. A comunicação à ANPD e aos titulares deve ocorrer em <b>três dias úteis</b>, contados do conhecimento pelo controlador, ressalvada legislação específica.")]
story += [Spacer(1, 4 * mm), data_table(
    ["Momento", "Ação"],
    [
        ["Detectar", "Preservar evidências, registrar horário, origem, sistemas e pessoas envolvidas."],
        ["Conter", "Revogar sessões e chaves, isolar recursos, bloquear vetores e proteger continuidade assistencial."],
        ["Avaliar", "Identificar titulares, dados, volume, medidas existentes, dano provável e relevância do risco."],
        ["Decidir", "Envolver direção, segurança, encarregado e jurídico; documentar comunicar ou não comunicar."],
        ["Comunicar", "Usar os canais e conteúdos exigidos pela ANPD e avisar titulares de modo claro quando aplicável."],
        ["Recuperar", "Restaurar com segurança, monitorar recorrência, corrigir causa raiz e registrar lições aprendidas."],
    ], [31 * mm, 131 * mm]
), Spacer(1, 5 * mm)]
story += [p("Fornecedores e transferências", sub_title)]
story += bullets([
    "Mapear hospedagem, e-mail, mensageria, suporte, pagamentos, contabilidade, telemedicina e qualquer acesso remoto.",
    "Assinar contrato com instruções, confidencialidade, suboperadores, segurança, incidentes, devolução e descarte.",
    "Avaliar localização dos dados e mecanismos de transferência internacional conforme a regulamentação da ANPD.",
    "Exigir evidências proporcionais ao risco e acompanhar mudanças relevantes do fornecedor.",
])
story += [callout("Teste de mesa", "Ao menos uma vez por ano, simule um incidente com direção, atendimento e tecnologia. Meça tempo de detecção, decisão, comunicação, recuperação e qualidade das evidências.", PALE_GREEN, GREEN), PageBreak()]

# 7 - Roadmap
story += [p("06  |  ROTEIRO 30-60-90", eyebrow), p("Plano prático de execução", section_title)]
story += [data_table(
    ["Prazo", "Entregas prioritárias", "Evidências"],
    [
        ["0-30 dias", "Responsável por privacidade; canal ativo; inventário inicial; retirada de senhas fixas; revisão de administradores; plano preliminar de incidentes.", "Designação, protocolo do canal, lista de sistemas, revisão de acessos e teste de backup."],
        ["31-60 dias", "ROPA completo; bases legais; avisos; políticas; contratos críticos; matriz de retenção; treinamento inicial.", "Documentos aprovados, contratos, presença e avaliação de treinamento."],
        ["61-90 dias", "RIPD dos fluxos de alto risco; simulado de incidente; teste de restauração; revisão de logs; plano de vulnerabilidades e continuidade.", "Relatório de impacto, ata do simulado, evidência de restauração e plano de correção."],
        ["Contínuo", "Revisão de acesso, terceiros, incidentes, mudanças do sistema, solicitações e eficácia dos controles.", "Painel mensal e revisão executiva trimestral."],
    ], [23 * mm, 86 * mm, 53 * mm]
), Spacer(1, 6 * mm)]
story += [p("Indicadores de acompanhamento", sub_title)]
story += bullets([
    "100% dos sistemas e fornecedores críticos inventariados e com responsável definido.",
    "100% das contas administrativas revisadas; zero senha fixa em código, manual ou mensagens.",
    "Percentual de solicitações respondidas dentro do prazo interno e com identidade confirmada.",
    "Tempo médio de detecção, contenção e decisão em incidentes simulados ou reais.",
    "Taxa de conclusão de treinamento e número de não conformidades repetidas.",
    "Percentual de backups testados e restaurados com sucesso no período.",
])
story += [callout("Critério de conclusão", "A etapa de 90 dias entrega uma base operacional. O programa somente permanece efetivo se novos processos, integrações, profissionais e riscos entrarem na revisão contínua.", PALE_BLUE, colors.HexColor("#277D9E")), PageBreak()]

# 8 - Checklist e fontes
story += [p("07  |  CHECKLIST E REFERÊNCIAS", eyebrow), p("Validação final e fontes oficiais", section_title)]
story += [p("Checklist gerencial", sub_title)]
check_rows = [
    ["Governança", "Responsáveis designados, ROPA, bases legais, avisos, RIPD e políticas aprovados."],
    ["Titulares", "Canal publicado, identidade confirmada, prazos internos e evidências de resposta."],
    ["Acessos", "Menor privilégio, MFA administrativo, inativação, revisão e logs."],
    ["Backups", "Senha única, AES, separação da senha, regra 3-2-1 e restauração testada."],
    ["Incidentes", "Plano, contatos, severidade, registro, simulado e decisão de comunicação."],
    ["Terceiros", "Inventário, contratos, suboperadores, segurança e transferências internacionais."],
    ["Pessoas", "Treinamento, confidencialidade, onboarding, mudança de função e desligamento."],
]
story += [data_table(["Área", "Condição de controle"], check_rows, [35 * mm, 127 * mm]), Spacer(1, 6 * mm)]
story += [p("Fontes oficiais consultadas", sub_title)]
sources = [
    ("Lei Geral de Proteção de Dados Pessoais - Lei 13.709/2018", "https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/L13709compilado.htm"),
    ("Digitalização e guarda de prontuários - Lei 13.787/2018", "https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/L13787.htm"),
    ("ANPD - Comunicação de incidentes de segurança", "https://www.gov.br/anpd/pt-br/assuntos/comunicacao-de-incidentes-de-seguranca-cis"),
    ("ANPD - Transferência internacional de dados", "https://www.gov.br/anpd/pt-br/assuntos/assuntos-internacionais/transferencia-internacional-de-dados"),
    ("ANPD - Regulamento para agentes de pequeno porte", "https://www.gov.br/anpd/pt-br/acesso-a-informacao/institucional/atos-normativos/regulamentacoes_anpd/resolucao-cd-anpd-no-2-de-27-de-janeiro-de-2022"),
    ("Cloudflare D1 - Data security", "https://developers.cloudflare.com/d1/reference/data-security/"),
]
for label, url in sources:
    story.append(p(f"<link href='{url}' color='#277D9E'><u>{label}</u></link>", small))
story += [Spacer(1, 7 * mm), callout("Nota de escopo", "Este plano oferece orientação técnica e gerencial com base nas informações disponíveis. Não constitui certificação de conformidade nem substitui avaliação jurídica, de segurança e de processos com acesso às práticas reais da organização.", PALE_ORANGE, ORANGE)]

OUTPUT.parent.mkdir(parents=True, exist_ok=True)
PlanDocument(str(OUTPUT)).build(story)
print(OUTPUT)
