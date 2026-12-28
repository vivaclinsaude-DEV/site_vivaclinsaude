from datetime import date
from html import escape
from pathlib import Path
from urllib.parse import urlencode
from xml.etree import ElementTree
import json
import re

root = Path(__file__).resolve().parent
template = (root / "site-template.html").read_text()
dist = root.parent / "public"
site_url = "https://www.vivaclinsaude.com.br/"

pages = {
    "inicio": ("index.html", "VivaClin Saúde | Clínica no Nacional, Contagem"),
    "especialidades": ("areas-de-atuacao.html", "Áreas de atuação"),
    "laser": ("laser-day.html", "Laser Day"),
    "sobre": ("sobre-nos.html", "Nossa Equipe"),
    "consultorio": ("consultorio.html", "Clínica"),
    "como-chegar": ("como-chegar.html", "Como chegar"),
    "parcerias": ("parcerias.html", "Parcerias e descontos"),
    "duvidas": ("duvidas.html", "Dúvidas"),
    "contato": ("contato.html", "Contato"),
    "privacidade": ("privacidade.html", "Política de privacidade"),
}

before, body = template.split("<main>", 1)
body, after = body.split("</main>", 1)
sections = re.findall(r'(<section[^>]* id="([^"]+)"[^>]*>.*?</section>)', body, re.S)
sections = {key: section for section, key in sections}
location = re.search(r'    <div class="clinic-location".*?(?=\n  </section>$)', sections["consultorio"], re.S)[0]
sections["consultorio"] = sections["consultorio"].replace(location + "\n", "")
sections["como-chegar"] = (
    '<section class="section" aria-labelledby="como-chegar-title">\n'
    '    <div class="heading"><h2 id="como-chegar-title">Como chegar</h2></div>\n'
    + location + '\n  </section>'
)
assert sections.keys() == pages.keys()

clinic_media = re.search(
    r'<div class="clinic-media">\s*(?P<tour><div class="clinic-tour">.*?)'
    r'(?P<gallery><div class="gallery" id="fotos-consultorio"[^>]*>.*?)\n    </div>',
    sections["consultorio"], re.S,
)
for key, title, content in (
    ("fotos-clinica", "Fotos da clínica", clinic_media["gallery"]),
    ("reel-tour-vivaclin", "Tour pela VivaClin Saúde",
     clinic_media["tour"].replace('controls playsinline preload="none"', 'controls autoplay muted playsinline preload="metadata"')),
):
    pages[key] = (f"{key}.html", title)
    sections[key] = f'''<section class="section" id="{key}">
    <div class="heading"><h1>{title}</h1></div>
    <div class="clinic-media clinic-media-single">
      {content.strip()}
    </div>
  </section>'''

care_page_metadata = {
    "estetica": (
        "Estética Facial e Corporal em Contagem | VivaClin Saúde",
        "Cuidados estéticos faciais e corporais na VivaClin Saúde, bairro Nacional, Contagem. "
        "Atendimento individualizado, saúde da pele, beleza natural, autoestima e bem-estar.",
    ),
    "psicologia": (
        "Psicologia e Saúde Emocional em Contagem | VivaClin Saúde",
        "Atendimento psicológico humanizado na VivaClin Saúde, bairro Nacional, Contagem. "
        "Acompanhamento emocional, ansiedade, estresse, autoestima, relacionamentos e autoconhecimento.",
    ),
    "nutricao": (
        "Nutrição e Nutrição Oncológica em Contagem | VivaClin Saúde",
        "Acompanhamento nutricional individualizado na VivaClin Saúde, bairro Nacional, Contagem. "
        "Reeducação alimentar, controle de peso, doença celíaca, nutrição clínica e oncológica.",
    ),
    "clinica-geral": (
        "Clínica Geral em Contagem – VivaClin Saúde",
        "Atendimento de Clínica Geral na VivaClin Saúde, no bairro Nacional, em Contagem. "
        "Consultas de rotina, check-ups, prevenção e acompanhamento individualizado de doenças crônicas.",
    ),
    "avaliacao-reumatologica": (
        "Guia de saúde: dores, articulações e mobilidade | VivaClin Saúde",
        "Informações sobre dor, rigidez e mobilidade, sinais de alerta e quando procurar Clínica Geral.",
    ),
    "saude-do-idoso": (
        "Guia de saúde: saúde da pessoa idosa | VivaClin Saúde",
        "Orientações sobre envelhecimento, autonomia, prevenção de quedas, sinais de alerta e quando procurar Clínica Geral.",
    ),
}
care_page_metadata.update({
    "laser": ("Laser Day | VivaClin Saúde", "Conheça o Laser Day da VivaClin Saúde em Contagem. Veja a próxima data, leia as orientações e consulte horários pelo WhatsApp."),
    "saude-digestiva": ("Guia de saúde: saúde digestiva | VivaClin Saúde", "Informações sobre sintomas digestivos, sinais de alerta e quando procurar Clínica Geral."),
    "parcerias": ("Parcerias e descontos | VivaClin Saúde", "Conheça as instituições parceiras da VivaClin Saúde e consulte condições para associados e beneficiários."),
})
laser_event = json.loads((root / "laser-day.json").read_text())
laser_date = date.fromisoformat(laser_event["next_date"])
laser_date_label = laser_date.strftime("%d/%m/%Y")
laser_whatsapp = "https://wa.me/5531920090831?" + urlencode({
    "text": f"Olá! Tenho interesse no Laser Day da VivaClin em {laser_date_label}. Poderiam me informar os horários disponíveis?",
})
laser_areas = laser_event["areas"]
laser_content = {
    "LASER_DATE": laser_date.isoformat(),
    "LASER_DATE_LABEL": laser_date_label,
    "LASER_WHATSAPP": escape(laser_whatsapp, quote=True),
    "LASER_AREAS": (
        "<ul>" + "".join(f"<li>{escape(area)}</li>" for area in laser_areas) + "</ul>"
        if laser_areas else "<p>Informe à recepção a região de interesse para confirmar se ela será atendida nesta edição.</p>"
    ),
}
for placeholder, value in laser_content.items():
    sections["laser"] = sections["laser"].replace("{{" + placeholder + "}}", value)

medical_consultation_team = (
    '<p>Dra. Danielle Lima da Costa · Médica generalista · CRM-MG 97775. '
    '<a href="#formacao-danielle" aria-label="Conheça a profissional Dra. Danielle Lima da Costa">Conheça a profissional</a>.</p>'
    '<p>Dra. Juliana Coimbra de Mendonça · Médica generalista · CRM-MG 100919. '
    '<a href="#formacao-juliana" aria-label="Conheça a profissional Dra. Juliana Coimbra de Mendonça">Conheça a profissional</a>.</p>'
)
health_guides = ("saude-digestiva", "avaliacao-reumatologica", "saude-do-idoso")
medical_pages = ("clinica-geral", *health_guides)
care_professionals = {
    **dict.fromkeys(medical_pages, medical_consultation_team),
    "nutricao": 'Atendimento com <a href="#equipe-silvia">Silvia Carvalho</a>, nutricionista – CRN-9 21912.',
    "psicologia": 'Atendimento com <a href="#equipe-jaqueline">Jaqueline Pantolfo</a>, psicóloga – CRP 04/43321.',
    "estetica": 'Atendimento com <a href="#equipe-bruna">Bruna Medeiros</a>, esteticista.',
}
for care_id, professionals in care_professionals.items():
    seo_title, _ = care_page_metadata[care_id]
    card = re.search(
        rf'<article class="card" id="{care_id}">.*?</article>',
        sections["especialidades"], re.S,
    )[0]
    card = re.sub(r'\n +<a class="care-card-link"[^>]*></a>', "", card, count=1)
    card = re.sub(r"<h2>(.*?)</h2>", r"<h1>\1</h1>", card, count=1)
    attribution = (
        '<div class="care-detail-steps care-professional">'
        + ('<h3>Consultas de Clínica Geral</h3>' + professionals if care_id in medical_pages
           else f'<h3>Profissionais responsáveis pelo atendimento</h3><p>{professionals}</p>')
        + '</div>'
    )
    if care_id in health_guides:
        card = re.sub(r"(\n\s*</div>\s*</article>)$", lambda match: "\n          " + attribution + match[0], card)
    else:
        card = card.replace("</header>", "</header>\n          " + attribution, 1)
    sections[care_id] = '<section class="section care-area-page">\n' + card + '\n  </section>'
    pages[care_id] = (f"{care_id}.html", seo_title)

partners = [
    ("Du Benefícios", "parceria-du-beneficios.svg"),
    ("Instituto Maria de Fátima", "parceria-instituto-maria-de-fatima.webp"),
    ("Projeto Silvinha Dudu", "parceria-projeto-social-acmc.webp"),
    ("Saúde não tem Idade", "parceria-saude-nao-tem-idade.webp"),
    ("Sindi-Asseio", "parceria-sindi-asseio.png"),
    ("Tríade Calistenia", "parceria-triade-calistenia.png"),
]
partner_cards = []
for name, logo in partners:
    artwork = f'<img src="images/{logo}" alt="Logomarca de {name}" loading="lazy">' if logo else ""
    note = '<small>Parceria com Rodrigo do Posto</small>' if name == "Instituto Maria de Fátima" else ""
    partner_cards.append(f'<li>{artwork}<span>{name}</span>{note}</li>')
sections["parcerias"] = sections["parcerias"].replace("<!-- partner-cards -->", "\n        ".join(partner_cards))
sections["contato"] = sections["contato"].replace(
    "<!-- partner-options -->", "\n              ".join(f"<option>{name}</option>" for name, _ in partners),
)

map_route = re.search(r'href="([^"]+)">Abrir no Google Maps</a>', location)[1]
map_embed = "https://maps.google.com/maps?" + urlencode({
    "q": "Rua Sete de Setembro, 863, Nacional, Contagem, MG",
    "output": "embed",
}).replace("&", "&amp;")

location_icon = re.search(
    r'<div class="hero-booking-info">.*?(<svg\b.*?</svg>)', sections["inicio"], re.S
)[1]

map_dialog = f"""    <dialog class="clinic-map" id="clinic-map" aria-labelledby="clinic-map-title">
      <div class="clinic-map-heading">
        <h2 id="clinic-map-title">Localização da VivaClin Saúde</h2>
        <form method="dialog"><button type="submit" class="booking-close">Fechar</button></form>
      </div>
      <div class="clinic-map-preview">
        <iframe title="Prévia do Google Maps" data-src="{map_embed}" tabindex="-1" aria-hidden="true"></iframe>
        <a href="{map_route}" aria-label="Abrir rota para a VivaClin Saúde no Google Maps"></a>
      </div>
      <p>Rua Sete de Setembro, 863 · Nacional, Contagem/MG</p>
      <a href="{map_route}">Abrir no Google Maps</a>
    </dialog>"""
def embedded_clinic_map(map_id):
    return f'''<div class="embedded-clinic-map">
      <iframe id="{map_id}" title="Mapa da VivaClin Saúde no Google Maps" src="{map_embed}"
        loading="lazy" referrerpolicy="strict-origin-when-cross-origin" tabindex="-1" aria-hidden="true"></iframe>
      <a href="{map_route}" target="_blank" rel="noopener noreferrer"
        aria-label="Abrir endereço da VivaClin Saúde no Google Maps"></a>
    </div>'''


sections["como-chegar"] = sections["como-chegar"].replace(
    "<!-- embedded-map -->", embedded_clinic_map("mapa-como-chegar")
)
clinic_map = (
    f'<a class="button clinic-map-link" href="{map_route}" data-preview-map>'
    f'{location_icon}Ver no mapa</a>'
)
for page_id in ("contato", "duvidas"):
    sections[page_id] = sections[page_id].replace("<!-- clinic-map -->", clinic_map)

additional_profiles = {
    "silvia": {
        "name": "Silvia Carvalho",
        "role": "Nutricionista | CRN-9 21912",
        "photo": "images/silvia-retrato-vivaclin.webp",
        "area": "nutricao",
        "area_label": "Nutrição",
        "focus": "Nutrição clínica e oncológica",
        "training": (
            "Formada pela PUC Minas.",
            "Formação complementar em Nutrição Clínica e Nutrição Oncológica pelo Hospital Santa Casa de BH, "
            "pela Associação Brasileira de Nutrição Oncológica e pela Universidade Federal de São João del-Rei.",
        ),
        "biography": (
            "Sou Silvia Carvalho, nutricionista formada pela PUC Minas. Minha formação complementar em Nutrição Clínica "
            "e Nutrição Oncológica orienta meu trabalho na VivaClin Saúde.",
            "No atendimento, converso com você sobre seus hábitos, preferências, rotina e objetivos. A partir dessa escuta, "
            "planejamos orientações alimentares que façam sentido para suas necessidades e sejam possíveis no dia a dia.",
            "Na nutrição oncológica, o acompanhamento considera as mudanças na alimentação durante o tratamento e pode "
            "ser integrado às orientações da equipe responsável.",
        ),
    },
    "jaqueline": {
        "name": "Jaqueline Pantolfo",
        "role": "Psicóloga | CRP 04/43321",
        "photo": "images/jaqueline-retrato-vivaclin.webp",
        "area": "psicologia",
        "area_label": "Psicologia",
        "focus": "Psicoterapia e saúde emocional",
        "training": (),
        "biography": (
            "Sou Jaqueline Pantolfo, psicóloga na VivaClin Saúde. O acompanhamento psicológico oferece um espaço de escuta "
            "para compreender emoções, refletir sobre escolhas e lidar com situações do dia a dia.",
            "Atendo pessoas que buscam apoio para lidar com ansiedade, estresse, luto, mudanças na vida e dificuldades nos "
            "relacionamentos, além de quem deseja se conhecer melhor.",
            "No primeiro encontro, conversamos sobre o que trouxe você ao atendimento e o que espera do acompanhamento. "
            "Definimos juntos os próximos passos, respeitando seu ritmo, sua autonomia e o sigilo profissional.",
        ),
    },
    "bruna": {
        "name": "Bruna Medeiros",
        "role": "Esteticista",
        "photo": "images/bruna-retrato-vivaclin.webp",
        "area": "estetica",
        "area_label": "Estética",
        "focus": "Cuidados estéticos faciais e corporais",
        "training": (),
        "biography": (
            "Sou Bruna Medeiros, esteticista na VivaClin Saúde. Meu atendimento é voltado para cuidados faciais e corporais, "
            "com atenção às características da pele, ao autocuidado e ao bem-estar.",
            "Na avaliação inicial, conversamos sobre suas expectativas, seus hábitos e seu histórico de saúde para "
            "identificar os cuidados adequados às suas necessidades.",
            "Os cuidados são planejados individualmente. A orientação sobre segurança e cuidados antes e depois do "
            "atendimento faz parte desse processo.",
        ),
    },
}

instagram = re.search(r'<a class="clinic-instagram" href="([^"]+)"[^>]*>(<svg.*?</svg>)</a>', before, re.S)
profile_social = (
    '<div class="profile-social">'
    f'<a href="{instagram[1]}" aria-label="Instagram institucional da VivaClin Saúde">{instagram[2]}</a></div>'
)

medical_profiles = {
    "juliana": {
        "name": "Dra. Juliana Coimbra de Mendonça",
        "role": "Médica generalista | CRM-MG 100919",
        "photo": "images/juliana-retrato-vivaclin.webp",
        "training": ("Graduada em Medicina pela FAME – Faculdade de Medicina de Barbacena.",),
        "card_area": ("avaliacao-reumatologica", "Dores, articulações e mobilidade"),
    },
    "danielle": {
        "name": "Dra. Danielle Lima da Costa",
        "role": "Médica generalista | CRM-MG 97775",
        "photo": "images/danielle-retrato-vivaclin.webp",
        "training": ("Graduada em Medicina pela FAMINAS BH, em julho de 2022.",),
        "card_area": ("saude-digestiva", "Saúde digestiva"),
        "card_training_institution": " pela Afya Educação Médica, em Belo Horizonte",
    },
}
medical_qualifications = json.loads((root / "review/qualificacoes-medicas.json").read_text())

profile_cards = []
professional_menu = []
for doctor, person in {**medical_profiles, **additional_profiles}.items():
    photo = person["photo"]
    name = person["name"]
    role = person["role"]
    profile = additional_profiles.get(doctor)
    biography = ""
    training_sentences = []
    care_details = ""
    social_row = "\n      " + profile_social
    visit_mode = "Consulta presencial na VivaClin Saúde."
    if doctor == "danielle":
        training_sentences.extend(
            sentence.replace("Graduada em Medicina", "<strong>Graduada em Medicina</strong>", 1)
            for sentence in person["training"]
        )
        biography = """      <p>Sou a Dra. Danielle Lima da Costa, médica generalista, com experiência no Centro de Saúde Rio Branco e no Gastrocentro Contagem.</p>
      <p>Na consulta de <strong>Clínica Geral</strong>, realizo uma avaliação integral da sua saúde, considerando os sintomas, os antecedentes clínicos e familiares, os hábitos alimentares e o estilo de vida. Avalio condições como hipertensão arterial, diabetes, alterações do colesterol, anemias, cansaço e outras queixas clínicas, além de revisar exames, orientar medidas preventivas e estabelecer um acompanhamento individualizado.</p>
      <p>Na consulta de <strong>Saúde Digestiva</strong>, avalio sintomas e alterações relacionados ao sistema digestivo, como azia, refluxo, dores abdominais, náuseas, sensação de estufamento, excesso de gases, constipação e diarreia. Investigo também condições como gastrite, intolerâncias alimentares, síndrome do intestino irritável, doença celíaca e alterações hepáticas, revisando exames e orientando o tratamento e o acompanhamento individualizado, com foco na saúde digestiva, no bem-estar e na qualidade de vida.</p>
      <p>Meu atendimento é pautado na escuta ativa, no acolhimento e na medicina baseada em evidências, buscando compreender cada paciente de forma integral, respeitando seu histórico, suas necessidades, suas particularidades e sua rotina.</p>
      <p>Acredito que o cuidado com a saúde vai além do tratamento de doenças, envolvendo prevenção, orientação, diagnóstico adequado e acompanhamento contínuo.</p>
      <p>Meu propósito é oferecer um atendimento humanizado, individualizado e acolhedor, construindo uma relação de confiança com cada paciente e contribuindo para sua saúde, seu bem-estar e sua qualidade de vida.</p>
      <p><strong>Atendo presencialmente e por teleconsulta.</strong></p>"""
        visit_mode = "Atendimento presencial e por teleconsulta."
        care_details = """      <fieldset class="doctor-care-switch">
        <legend>Consultas de Clínica Geral e temas dos guias de saúde</legend>
        <div class="doctor-care-options">
          <label><input type="radio" name="detalhes-area" value="geral" checked> Clínica Geral</label>
          <label><input type="radio" name="detalhes-area" value="digestiva"> Saúde digestiva</label>
        </div>
        <div class="doctor-care-details">
          <div class="doctor-care-general">
            <h3>Clínica Geral</h3>
            <p>Consultas de rotina e de prevenção, com avaliação das suas queixas, revisão de exames e acompanhamento da saúde ao longo do tempo.</p>
            <ul class="doctor-care-topics">
              <li>Check-ups</li><li>Prevenção</li><li>Revisão de exames</li><li>Acompanhamento clínico geral</li>
            </ul>
          </div>
          <div class="doctor-care-digestive">
            <h3><a href="#saude-digestiva">Guia de saúde digestiva</a></h3>
            <p>Na consulta de Clínica Geral, avalio queixas como azia, dor abdominal, estufamento e alterações do intestino. Conversamos sobre quando os sintomas começaram, como afetam sua rotina e se há necessidade de exames ou encaminhamento.</p>
            <ul class="doctor-care-topics">
              <li>Azia</li><li>Dor abdominal</li><li>Estufamento</li><li>Alterações intestinais</li>
            </ul>
          </div>
        <dl>
          <div><dt>Idade de atendimento</dt><dd>A partir de 15 anos</dd></div>
          <div><dt>Retorno</dt><dd>Em até 30 dias</dd></div>
          <div><dt>Formas de pagamento</dt><dd>Cartão de crédito, dinheiro, Pix e transferência bancária</dd></div>
        </dl>
        </div>
      </fieldset>"""
    elif doctor == "juliana":
        biography = """      <p>Sou a Dra. Juliana Coimbra de Mendonça, médica generalista, <strong>graduada em Medicina</strong> pela FAME – Faculdade de Medicina de Barbacena.</p>
      <p>Na consulta de <strong>Clínica Geral</strong>, realizo uma avaliação abrangente da sua saúde, considerando os sintomas apresentados, o histórico clínico e familiar, os hábitos de vida e os medicamentos em uso. Avalio condições como hipertensão arterial, diabetes, alterações do colesterol, cansaço, dores e distúrbios do sono, além de revisar exames, orientar medidas preventivas e definir o acompanhamento individualizado.</p>
      <p>Na consulta de <strong>Dores, Articulações e Mobilidade</strong>, avalio sintomas como dores musculares e articulares, rigidez, inchaço, dores na coluna, limitações de movimento e desconfortos persistentes. Investigo suas possíveis causas, reviso exames e considero o impacto desses sintomas nas atividades diárias, buscando orientar o tratamento, melhorar a mobilidade e favorecer a qualidade de vida.</p>
      <p>Na consulta de <strong>Saúde da Pessoa Idosa</strong>, realizo uma avaliação integral da saúde durante o envelhecimento, considerando aspectos físicos, cognitivos, emocionais e funcionais. Avalio alterações de memória, sono, equilíbrio, risco de quedas, fragilidade, doenças crônicas e medicamentos em uso, com atenção especial à preservação da autonomia, da independência e da qualidade de vida.</p>
      <p>Meu atendimento é pautado na escuta ativa, no acolhimento e na medicina baseada em evidências, buscando compreender cada paciente de forma integral, respeitando seu histórico de saúde, suas necessidades, suas particularidades e sua rotina.</p>
      <p>Acredito que cuidar da saúde vai além do tratamento de doenças. Envolve prevenção, orientação, acompanhamento contínuo e valorização da autonomia em todas as fases da vida.</p>
      <p>Meu propósito é oferecer um atendimento humanizado, individualizado e acolhedor, construindo uma relação de confiança com cada paciente e contribuindo para sua saúde, seu bem-estar e sua qualidade de vida.</p>"""
        care_details = """      <fieldset class="doctor-care-switch">
        <legend>Consultas de Clínica Geral e temas dos guias de saúde</legend>
        <div class="doctor-care-options">
          <label><input type="radio" name="detalhes-area" value="idoso"> Saúde da pessoa idosa</label>
          <label><input type="radio" name="detalhes-area" value="reumatologica"> Dores, articulações e mobilidade</label>
          <label><input type="radio" name="detalhes-area" value="clinica" checked> Clínica Geral</label>
        </div>
        <div class="doctor-care-details">
          <div class="doctor-care-elder">
            <div class="doctor-care-heading"><h3><a href="#saude-do-idoso">Guia de saúde da pessoa idosa</a></h3></div>
            <p>Na consulta de Clínica Geral, conversamos sobre memória, sono, quedas e atividades do dia a dia. Também reviso os medicamentos em uso e oriento o acompanhamento conforme as necessidades da pessoa idosa.</p>
            <ul class="doctor-care-topics">
              <li>Memória</li><li>Sono</li><li>Autonomia</li><li>Prevenção de quedas</li><li>Revisão de medicamentos</li>
            </ul>
          </div>
          <div class="doctor-care-rheumatic">
            <div class="doctor-care-heading"><h3><a href="#avaliacao-reumatologica">Guia sobre dores, articulações e mobilidade</a></h3></div>
            <p>Na consulta de Clínica Geral, avalio dores, rigidez, inchaço e dificuldades de movimento. Considero o histórico e o impacto dos sintomas na rotina para orientar os próximos passos e, quando necessário, encaminhar para avaliação especializada.</p>
            <ul class="doctor-care-topics">
              <li>Dor</li><li>Rigidez</li><li>Inchaço</li><li>Cansaço</li><li>Mobilidade</li>
            </ul>
          </div>
          <div class="doctor-care-clinical">
            <div class="doctor-care-heading"><h3>Clínica Geral</h3><span>CRM-MG 100919</span></div>
            <p>Consultas de rotina e de prevenção, com avaliação das queixas, revisão de exames e acompanhamento da pressão arterial, do sono e de outras necessidades de saúde.</p>
            <ul class="doctor-care-topics">
              <li>Check-ups</li><li>Acompanhamento da pressão arterial</li><li>Prevenção</li><li>Revisão de exames</li><li>Queixas de sono</li>
            </ul>
          </div>
        </div>
      </fieldset>"""
    teleconsultation = (
        '              <label><input type="radio" name="modalidade" value="Teleconsulta"> Teleconsulta</label>'
        if doctor == "danielle" else ""
    )
    area_field = ""
    registered_training = [
        item for item in medical_qualifications.get(doctor, [])
        if item["situacao"] == "cadastrada"
    ]
    public_training = [
        f'Pós-graduação lato sensu em {escape(item.get("area_no_cabecalho", item["curso"]))}'
        for item in medical_qualifications.get(doctor, [])
        if item.get("publicar_na_legenda") or (item in registered_training and item.get("area_no_cabecalho"))
    ]
    if doctor in medical_profiles:
        caption_training = "".join(
            f'<span class="hero-caption-qualification">{course} <span>NÃO ESPECIALISTA</span></span>'
            for course in public_training
        )
        sections["inicio"] = sections["inicio"].replace(
            f"\n          <!-- hero-training-{doctor} -->",
            f"\n          {caption_training}" if caption_training else "",
        )
    training_sentences.extend(
        f'Médica com <strong>pós-graduação lato sensu em {escape(item.get("area_no_cabecalho") or item["curso"])}</strong>'
        f'{escape(item["curso"].removeprefix(item.get("area_no_cabecalho") or item["curso"]))} — NÃO ESPECIALISTA.'
        for item in registered_training
    )
    header_training = "".join(
        f'\n      <p>Médica com pós-graduação lato sensu em {escape(item["area_no_cabecalho"])} — NÃO ESPECIALISTA</p>'
        for item in registered_training if item.get("area_no_cabecalho")
    )
    if training_sentences:
        intro, _, remaining_biography = biography.partition("</p>")
        training = " ".join(training_sentences)
        biography = f"{intro} {training}</p>{remaining_biography}"
    if doctor == "juliana":
        intro, _, remaining_biography = biography.partition("</p>")
        qualifications = "".join(
            f" Concluí a <strong>{course.replace('Pós-graduação', 'pós-graduação', 1)}</strong>. <strong>NÃO ESPECIALISTA</strong>."
            for course in public_training
        )
        biography = f"{intro}{qualifications}</p>{remaining_biography}"
    if profile:
        biography = "\n".join(f"      <p>{paragraph}</p>" for paragraph in profile["biography"])
        if profile["training"]:
            training = "".join(f"<li>{item}</li>" for item in profile["training"])
            biography += f"\n      <h3>Formação</h3>\n      <ul>{training}</ul>"
        area_id = profile["area"]
        area_label = profile["area_label"]
        area_field = f'''          <label class="doctor-area">Área de atendimento
            <select name="area"><option>{area_label}</option></select>
          </label>'''
        care_details = f"""      <div class="doctor-care-details professional-care-area">
        <img src="images/arte-atuacao-{area_id}.png" alt="">
        <div><h3><a href="#{area_id}">{area_label}</a></h3><p>{profile["focus"]}</p></div>
      </div>"""

    appointment_note = (
        '<p class="doctor-appointment-note">A partir de 15 anos · Retorno em até 30 dias</p>'
        if doctor == "danielle" else ""
    )
    gallery_photos = [
        (photo, "Dra. Juliana Coimbra de Mendonça de jaleco branco"),
        ("images/juliana-retrato-1.webp", "Dra. Juliana com jaleco branco"),
        ("images/juliana-retrato-2.webp", "Dra. Juliana sentada"),
        ("images/danielle-recepcao.webp", "Recepção da VivaClin Saúde"),
        ("images/danielle-consultorio.webp", "Sala de atendimento da VivaClin Saúde"),
    ]
    if doctor == "danielle":
        gallery_photos = [
            (photo, "Dra. Danielle Lima da Costa em pé, de jaleco branco"),
            ("images/danielle-retrato-1.webp", "Dra. Danielle com estetoscópio"),
            ("images/danielle-retrato-2.webp", "Dra. Danielle em pé com jaleco"),
            ("images/danielle-retrato-3.webp", "Dra. Danielle de braços cruzados"),
            ("images/danielle-recepcao.webp", "Recepção da VivaClin Saúde"),
            ("images/danielle-consultorio.webp", "Sala de atendimento da VivaClin Saúde"),
        ]
    if profile:
        gallery_photos = [
            (photo, name),
            ("images/danielle-recepcao.webp", "Recepção da VivaClin Saúde"),
            ("images/danielle-consultorio.webp", "Sala de atendimento da VivaClin Saúde"),
        ]
    gallery_items = "\n".join(
        f'        <a href="{src}">{alt}</a>'
        for src, alt in gallery_photos
    )
    first_gallery_photo = gallery_photos[0][0]
    portrait_label = f"Ver foto inteira de {name}" if profile else f"Ver foto inteira da {name}"
    intro_photo = (
        f'<a class="doctor-portrait-link" href="{photo}" data-open-doctor-photos '
        f'aria-label="{portrait_label}" aria-haspopup="dialog">'
        f'<img src="{photo}" width="144" height="144" alt="{name}"></a>'
    )
    payment_info = (
        "<p>Consulte a recepção sobre as formas de atendimento.</p>" if profile else
        '<p>Atendimento particular. Veja as <a href="#parcerias">parcerias e descontos</a>.</p>'
    )
    key = f"equipe-{doctor}"
    filename = f"{doctor}.html" if profile else f"dra-{doctor}.html"
    pages[key] = (filename, name)
    professional_menu.append((
        doctor not in medical_profiles,
        name.removeprefix("Dra. ").casefold(),
        f'<li><a href="{filename}">{escape(name)}</a></li>',
    ))
    details = person["training"]
    if profile:
        details += (f'Atuação em {profile["focus"].lower()}.',)
    profile_details = "".join(f"<p>{escape(detail)}</p>" for detail in details)
    card_role = role
    if doctor in medical_profiles:
        card_role = role.replace(" | ", " · ")
        profile_details = profile_details.replace("Graduada em Medicina", "<strong>Graduada em Medicina</strong>", 1)
        training_institution = escape(person.get("card_training_institution", ""))
        profile_details += "".join(
            f'<p><strong>{course}</strong>{training_institution}</p>'
            '<p class="profile-qualification-note">NÃO ESPECIALISTA</p>'
            for course in public_training
        )
    area_id, area_name = (profile["area"], profile["area_label"]) if profile else person["card_area"]
    profile_area = f"""
          <a class="profile-area" href="#{area_id}">
            <img src="images/arte-atuacao-{area_id}.png" alt="" width="64" height="64" loading="lazy">
            <span><small>Área de atuação</small><strong>{escape(area_name)}</strong></span>
          </a>"""
    profile_cards.append(f'''      <article class="profile-card" id="{key}">
        <a class="profile-portrait-link" href="{filename}" aria-label="Conheça o perfil de {escape(name, quote=True)}">
          <img src="{photo}" alt="{escape(name, quote=True)}" loading="lazy">
        </a>
        <div class="profile-summary">
          <h3><a href="{filename}">{escape(name)}</a></h3>
          <p class="profile-role">{escape(card_role)}</p>
          {profile_details}{profile_area}
        </div>
      </article>''')
    sections[key] = f"""<section class="section doctor-page" id="{key}">
    <div class="doctor-intro">
      {intro_photo}
      <h1>{name}</h1>
      <p>{role}</p>{header_training}{social_row}
      <div class="doctor-jump-links">
        <a class="button" href="#formacao-{doctor}">Sobre</a>
        <a class="button" href="{first_gallery_photo}" data-open-doctor-photos aria-haspopup="dialog">Fotos</a>
        <a class="button" href="#atendimento-{doctor}">Detalhes</a>
      </div>
    </div>
    <div class="doctor-appointment" id="agendamento-{doctor}">
      <div>
        <form class="doctor-appointment-form" action="contato.html#contact-form" method="get">
          <input type="hidden" name="profissional" value="{doctor}">
          <fieldset class="doctor-modalities">
            <legend>Modalidade</legend>
            <div>
              <label><input type="radio" name="modalidade" value="Presencial" checked> Presencial</label>
{teleconsultation}
            </div>
          </fieldset>
{area_field}
          <div class="doctor-address">
            <div><strong>Endereço</strong><a href="{map_route}" data-preview-map>{location_icon}Ver no mapa</a></div>
            <p>Rua Sete de Setembro, 863 · Nacional, Contagem/MG</p>
          </div>
{appointment_note}
          <p class="doctor-appointment-note">O valor da consulta é informado pela recepção pelo WhatsApp.</p>
          <a class="button" href="https://sistema.vivaclinsaude.com.br/portal-paciente" data-open-booking aria-haspopup="dialog">Agende sua consulta</a>
        </form>
      </div>
      <div class="doctor-schedule">
        <h2>Localização</h2>
        {embedded_clinic_map(f"mapa-{doctor}")}
        <a href="{map_route}">Abrir no Google Maps</a>
      </div>
    </div>
    <div class="doctor-info doctor-about" id="formacao-{doctor}">
      <h2>Sobre a profissional</h2>
{biography}
    </div>
    <div hidden class="doctor-gallery" id="fotos-{doctor}">
{gallery_items}
    </div>
      <dialog class="doctor-lightbox" aria-label="Galeria de fotos">
        <div class="doctor-lightbox-layout">
          <p class="doctor-photo-count" aria-live="polite"></p>
          <form method="dialog"><button class="doctor-photo-close" aria-label="Fechar galeria" autofocus>×</button></form>
          <button class="doctor-photo-prev" type="button" aria-label="Foto anterior">‹</button>
          <img class="doctor-photo-full" alt="">
          <button class="doctor-photo-next" type="button" aria-label="Próxima foto">›</button>
        </div>
      </dialog>
    <div class="doctor-info" id="atendimento-{doctor}">
      <h2>Detalhes do atendimento</h2>
      <p>{visit_mode}</p>
      <p><a href="#como-chegar">{location_icon}Rua Sete de Setembro, 863 · Nacional, Contagem/MG</a></p>
      {payment_info}
{care_details}
    </div>
  </section>"""

sections["sobre"] = sections["sobre"].replace("      <!-- professional-cards -->", "\n".join(profile_cards))
before = before.replace("<!-- professional-menu -->", "\n        ".join(item for _, _, item in sorted(professional_menu)))

destinations = {}
for page_id, (filename, _) in pages.items():
    for fragment in re.findall(r'\bid="([^"]+)"', sections[page_id]):
        destinations[fragment] = filename + "#" + fragment
    destinations[page_id] = filename

for section_id in ("especialidades", "sobre", "consultorio"):
    filename, title = pages[section_id]
    old = f'<summary>{title}</summary>'
    new = (
        f'<summary><a class="nav-page-link" href="{filename}">{title}</a>'
        f'<span class="nav-mobile-label">{title}</span></summary>'
    )
    assert old in before, title
    before = before.replace(old, new, 1)

clinic_data = {
    "@context": "https://schema.org",
    "@type": "MedicalClinic",
    "@id": site_url + "#vivaclin-saude",
    "name": "VivaClin Saúde",
    "legalName": "Vivaclin Saúde Ltda.",
    "description": "Consultas de Clínica Geral com médicas generalistas, no bairro Nacional em Contagem, MG.",
    "taxID": "61.941.830/0001-08",
    "url": site_url,
    "telephone": "+55 31 92009-0831",
    "email": "saudevivaclin@gmail.com",
    "address": {
        "@type": "PostalAddress",
        "streetAddress": "Rua Sete de Setembro, 863, Nacional",
        "addressLocality": "Contagem",
        "addressRegion": "MG",
        "postalCode": "32185-060",
        "addressCountry": "BR",
    },
    "openingHoursSpecification": {
        "@type": "OpeningHoursSpecification",
        "dayOfWeek": ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
        "opens": "08:00",
        "closes": "18:00",
    },
    "hasMap": "https://www.google.com/maps/search/?api=1&" + urlencode({
        "query": "VivaClin Saúde, Rua Sete de Setembro, 863, Nacional, Contagem, MG",
    }),
    "image": site_url + "images/equipe-abertura-nitida.webp",
    "logo": site_url + "images/logo-vivaclin-terracota.svg",
    "sameAs": ["https://www.instagram.com/vivaclin_saude/"],
}

home_menu_sections = (
    "especialidades", "sobre", "laser", "consultorio", "como-chegar", "parcerias", "duvidas", "contato",
)
home_content = "\n".join(
    [sections["inicio"]]
    + [re.sub(r"<(/?)h1(?=[>\s])", r"<\1h2", sections[key]) for key in home_menu_sections]
)

sitemap = ElementTree.Element("urlset", xmlns="http://www.sitemaps.org/schemas/sitemap/0.9")
for page_id, (filename, title) in pages.items():
    home = page_id == "inicio"
    canonical = site_url if home else site_url + filename
    ElementTree.SubElement(ElementTree.SubElement(sitemap, "url"), "loc").text = canonical
    main = '<main class="home-page">' if home else '<main class="inner-page">'
    if not home and page_id not in care_page_metadata:
        title = f"{title} | VivaClin Saúde"
    content = home_content if home else sections[page_id]
    if "<h1" not in content:
        content = re.sub(r"<h2(\b[^>]*)>(.*?)</h2>", r"<h1\1>\2</h1>", content, count=1, flags=re.S)
    shared_map = map_dialog if "data-preview-map" in content else ""
    html = before + main + "\n  " + content + "\n</main>\n" + shared_map + after
    html = re.sub(
        r'href="#([^"]+)"',
        lambda match: (
            match[0] if page_id == "privacidade" and match[1].startswith("privacidade-")
            else f'href="{destinations[match[1]]}"'
        ),
        html,
    )
    html = re.sub(r"<title>.*?</title>", f"<title>{title}</title>", html, count=1)
    search_metadata = f'<link rel="canonical" href="{canonical}">\n'
    if page_id in ("inicio", "contato"):
        search_metadata += (
            '<script type="application/ld+json">\n'
            + json.dumps(clinic_data, ensure_ascii=False, indent=2)
            + '\n</script>\n'
        )
    html = html.replace("</head>", search_metadata + "</head>", 1)
    if page_id in care_page_metadata:
        description = care_page_metadata[page_id][1]
        html = re.sub(
            r'<meta name="description" content="[^"]+">',
            f'<meta name="description" content="{description}">',
            html, count=1,
        )
    page_description = re.search(r'<meta name="description" content="([^"]*)">', html)[1]
    sharing = (
        '<meta property="og:site_name" content="VivaClin Saúde">\n'
        f'<meta property="og:title" content="{escape(title, quote=True)}">\n'
        f'<meta property="og:description" content="{page_description}">\n'
        f'<meta property="og:url" content="{canonical}">\n'
        f'<meta property="og:image" content="{site_url}images/equipe-abertura-nitida.webp">\n'
    )
    html = html.replace("</head>", sharing + "</head>", 1)
    if page_id == "especialidades":
        html = html.replace("</head>", '<script>if (location.hash === "#saude-digestiva") location.replace("saude-digestiva.html" + location.search);</script>\n</head>', 1)
    if home:
        html = html.replace("<body>", '<body class="home-shell">', 1)
        html = html.replace(
            '<main class="home-page">',
            '<div class="home-viewport" role="region" aria-label="Conteúdo da página inicial" tabindex="0">\n'
            '<main class="home-page">',
            1,
        )
        html = html.replace("</footer>", "</footer>\n</div>", 1)
        legacy = {key: url for key, url in destinations.items() if not url.startswith("index.html")}
        legacy["convenios"] = "parcerias.html"
        legacy["nossa-equipe"] = destinations["sobre"]
        legacy["areas-de-atuacao"] = destinations["especialidades"]
        redirect = (
            '<script>\n'
            '  const oldSection = ' + json.dumps(legacy, ensure_ascii=False) + ';\n'
            '  const destination = oldSection[location.hash.slice(1)];\n'
            '  if (typeof destination === "string") location.replace(destination);\n'
            '</script>\n'
        )
        html = html.replace("</head>", redirect + "</head>", 1)
    (dist / filename).write_text(html)

ElementTree.indent(sitemap)
paths = ["/" + entry.findtext("loc").removeprefix(site_url) for entry in sitemap]
(root / "paths.json").write_text(json.dumps(paths, ensure_ascii=False, indent=2) + "\n")

(dist / "convenios.html").write_text(
    '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">'
    '<meta http-equiv="refresh" content="0; url=parcerias.html">'
    f'<link rel="canonical" href="{site_url}parcerias.html">'
    '<title>Parcerias e descontos | VivaClin Saúde</title></head>'
    '<body><a href="parcerias.html">Acessar Parcerias e descontos</a></body></html>'
)
