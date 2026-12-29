#!/usr/bin/env python3
"""Converte o banco SQLite legado Vivaclin V5.6 em INSERTs PostgreSQL.

O arquivo gerado contém dados pessoais e nunca deve ser versionado.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import secrets
import sqlite3
from datetime import datetime, timezone
from pathlib import Path


def sql(value):
    if value is None or value == "":
        return "NULL"
    if isinstance(value, bool):
        return "true" if value else "false"
    if isinstance(value, (int, float)):
        return str(value)
    return "'" + str(value).replace("'", "''") + "'"


def boolean(value):
    return "true" if int(value or 0) else "false"


def date_value(value):
    if not value:
        return "NULL"
    text = str(value).strip()
    for pattern in ("%Y-%m-%d", "%d/%m/%Y"):
        try:
            return sql(datetime.strptime(text[:10], pattern).date().isoformat())
        except ValueError:
            pass
    return "NULL"


def timestamp_value(value):
    if not value:
        return "now()"
    text = str(value).strip().replace(" ", "T")
    return sql(text)


def valid_email(value):
    return bool(re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", (value or "").strip()))


def pbkdf2(password):
    salt = os.urandom(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, 100_000)
    import base64

    return digest.hex(), base64.b64encode(salt).decode()


def rows(connection, table):
    return connection.execute(f'SELECT * FROM "{table}" ORDER BY id').fetchall()


def write_insert(handle, table, columns, values, conflict="id"):
    handle.write(
        f"insert into public.{table} ({', '.join(columns)}) values\n  "
        + ",\n  ".join("(" + ", ".join(row) + ")" for row in values)
        + f"\non conflict ({conflict}) do nothing;\n\n"
    )


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("sqlite", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()

    connection = sqlite3.connect(args.sqlite)
    connection.row_factory = sqlite3.Row
    now = datetime.now(timezone.utc).isoformat()

    with args.output.open("w", encoding="utf-8", newline="\n") as out:
        out.write(
            "-- DADOS PRIVADOS DA VIVACLIN. NAO VERSIONAR OU ENVIAR AO GITHUB.\n"
            "-- Execute somente depois de schema_structured.sql, primeiro na homologacao.\n"
            "begin;\n\n"
        )

        config_values = []
        for row in rows(connection, "configuracoes"):
            config_values.append([
                sql(row["id"]), sql(row["nome_clinica"]), sql(row["telefone"]),
                sql(row["endereco"]), sql(row["cnpj"]), sql(row["dias_retorno"]),
                sql(row["hora_inicial"]), sql(row["hora_final"]), sql(row["intervalo"]),
                sql(row["valor_sindi"]), sql(row["desconto_especial"]),
                sql(row["valor_domiciliar"]), sql(row["taxa_credito"]),
                sql(row["taxa_debito"]), sql(row["repasse_nutricao"]),
                sql(row["repasse_outros"]), boolean(row["impedir_sobreposicao"]),
                boolean(row["bloquear_passados"]), boolean(row["permitir_encaixe"]),
                sql(row["modalidade_padrao"]), sql(row["cor_primaria"]),
                sql(row["cor_secundaria"]), "now()", "now()",
            ])
        if config_values:
            write_insert(out, "configuracoes", [
                "id", "nome_clinica", "telefone", "endereco", "cnpj", "dias_retorno",
                "hora_inicial", "hora_final", "intervalo", "valor_sindi",
                "desconto_especial", "valor_domiciliar", "taxa_credito", "taxa_debito",
                "repasse_nutricao", "repasse_outros", "impedir_sobreposicao",
                "bloquear_passados", "permitir_encaixe", "modalidade_padrao",
                "cor_primaria", "cor_secundaria", "created_at", "updated_at",
            ], config_values)

        simple_tables = {
            "convenios": ["id", "nome", "ativo"],
            "formas_pagamento": ["id", "nome", "ativo"],
        }
        for table, columns in simple_tables.items():
            values = [[sql(row["id"]), sql(row["nome"]), boolean(row["ativo"])] for row in rows(connection, table)]
            if values:
                write_insert(out, table, columns, values)

        specialties = [[
            sql(row["id"]), sql(row["nome"]), sql(row["valor"]), sql(row["duracao"]),
            boolean(row["ativo"]), sql(row["repasse"]),
        ] for row in rows(connection, "especialidades")]
        if specialties:
            write_insert(out, "especialidades",
                         ["id", "nome", "valor", "duracao", "ativo", "repasse_percentual"],
                         specialties)

        professionals = [[
            sql(row["id"]), sql(row["nome"]), boolean(row["ativo"]),
        ] for row in rows(connection, "profissionais")]
        if professionals:
            write_insert(out, "profissionais", ["id", "nome", "ativo"], professionals)

        patients = [[
            sql(row["id"]), sql(row["nome"]), sql(row["cpf"]), sql(row["telefone"]),
            sql(row["whatsapp"]), sql(row["telefone_secundario"]), sql(row["email"]),
            date_value(row["data_nascimento"]), sql(row["convenio"]),
            sql(row["tipo_atendimento"]), sql(row["especialidade_desejada"]),
            sql(row["profissional_referencia"]), sql(row["cep"]), sql(row["logradouro"]),
            sql(row["numero"]), sql(row["complemento"]), sql(row["bairro"]),
            sql(row["municipio"]), sql(row["uf"]), sql(row["observacao"]),
            boolean(row["ativo"]), timestamp_value(row["data_cadastro"]), "now()",
        ] for row in rows(connection, "pacientes")]
        if patients:
            write_insert(out, "pacientes", [
                "id", "nome", "cpf", "telefone", "whatsapp", "telefone_secundario",
                "email", "data_nascimento", "convenio", "tipo_atendimento",
                "especialidade_desejada", "profissional_referencia", "cep",
                "logradouro", "numero", "complemento", "bairro", "municipio", "uf",
                "observacao", "ativo", "created_at", "updated_at",
            ], patients)

        appointment_values = []
        pending_appointment_ids = set()
        pending_records = []
        for row in rows(connection, "consultas"):
            if not row["data_consulta"] or not row["hora_consulta"]:
                pending_appointment_ids.add(row["id"])
                pending_records.append([
                    sql("Vivaclin V5.6"),
                    sql("consultas"),
                    sql(row["id"]),
                    sql("Consulta sem data ou horário no banco legado"),
                    sql(json.dumps(dict(row), ensure_ascii=False)),
                ])
                continue
            appointment_values.append([
                sql(row["id"]), sql(row["paciente_id"]),
                f"(select id from public.profissionais where lower(nome)=lower({sql(row['profissional'])}) limit 1)",
                f"(select id from public.especialidades where lower(nome)=lower({sql(row['especialidade'])}) limit 1)",
                f"(select id from public.convenios where lower(nome)=lower({sql(row['convenio'])}) limit 1)",
                sql(row["paciente_nome"]), sql(row["cpf"]), sql(row["telefone"]),
                sql(row["especialidade"]), sql(row["profissional"]),
                date_value(row["data_consulta"]), sql(row["hora_consulta"]),
                sql(row["status"]), sql(row["tipo_convenio"]),
                sql(row["forma_pagamento"]), sql(row["valor"]), sql(row["repasse"]),
                sql(row["status_financeiro"]), sql(row["tipo_consulta"]),
                sql(row["modalidade"]), boolean(row["eh_retorno"]),
                sql(row["observacao"]), timestamp_value(row["data_cadastro"]), "now()",
            ])
        if appointment_values:
            write_insert(out, "consultas", [
                "id", "paciente_id", "profissional_id", "especialidade_id", "convenio_id",
                "paciente_nome_snapshot", "cpf_snapshot", "telefone_snapshot",
                "especialidade_snapshot", "profissional_snapshot", "data_consulta",
                "hora_consulta", "status", "tipo_convenio", "forma_pagamento", "valor",
                "repasse", "status_financeiro", "tipo_consulta", "modalidade",
                "eh_retorno", "observacao", "created_at", "updated_at",
            ], appointment_values)

        payments = []
        for row in rows(connection, "pagamentos"):
            if row["consulta_id"] in pending_appointment_ids:
                pending_records.append([
                    sql("Vivaclin V5.6"),
                    sql("pagamentos"),
                    sql(row["id"]),
                    sql("Pagamento vinculado a consulta sem data ou horário"),
                    sql(json.dumps(dict(row), ensure_ascii=False)),
                ])
                continue
            payments.append([
                sql(row["id"]), sql(row["consulta_id"]), date_value(row["data_lancamento"]),
                sql(row["descricao"]), sql(row["valor"]), sql(row["forma_pagamento"]),
                sql(row["status"]), "now()", "now()",
            ])
        if payments:
            write_insert(out, "pagamentos", [
                "id", "consulta_id", "data_lancamento", "descricao", "valor",
                "forma_pagamento", "status", "created_at", "updated_at",
            ], payments)

        if pending_records:
            write_insert(out, "pendencias_migracao", [
                "origem", "tabela_origem", "registro_origem_id", "motivo", "dados",
            ], pending_records, conflict="id")

        blocks = [[
            sql(row["id"]),
            f"(select id from public.profissionais where lower(nome)=lower({sql(row['profissional'])}) limit 1)",
            sql(row["profissional"]), date_value(row["data_bloqueio"]),
            sql(row["hora_inicio"]), sql(row["hora_fim"]), sql(row["tipo"]),
            sql(row["motivo"]), boolean(row["ativo"]), timestamp_value(row["data_cadastro"]),
        ] for row in rows(connection, "bloqueios_agenda")]
        if blocks:
            write_insert(out, "bloqueios_agenda", [
                "id", "profissional_id", "profissional_snapshot", "data_bloqueio",
                "hora_inicio", "hora_fim", "tipo", "motivo", "ativo", "created_at",
            ], blocks)

        out.write(
            "insert into public.prontuarios (paciente_id)\n"
            "select id from public.pacientes\n"
            "on conflict (paciente_id) do nothing;\n\n"
        )

        imported_users = 0
        skipped_users = 0
        for row in rows(connection, "usuarios"):
            email = (row["email"] or "").strip().lower()
            if not valid_email(email):
                skipped_users += 1
                continue
            # A migração nunca cria senha inicial conhecida ou compartilhada.
            # O Administrador deve usar “Resetar senha” para entregar uma senha
            # provisória individual ao usuário após validar o cadastro.
            password_hash, salt = pbkdf2(secrets.token_urlsafe(32))
            role = row["perfil"] if row["perfil"] in ("Administrador", "Gerente", "Usuário", "Profissional") else "Usuário"
            out.write(
                "insert into public.auth_users "
                "(username, display_name, role, active, password_hash, password_salt, "
                "must_change_password, created_at, updated_at) values "
                f"({sql(email)}, {sql(row['nome'])}, {sql(role)}, {boolean(row['ativo'])}, "
                f"{sql(password_hash)}, {sql(salt)}, true, {sql(now)}, {sql(now)}) "
                "on conflict (username) do update set "
                "display_name=excluded.display_name, role=excluded.role, "
                "active=excluded.active, updated_at=excluded.updated_at;\n"
            )
            if row["profissional_id"]:
                out.write(
                    "insert into public.usuario_profissional (user_id, profissional_id) "
                    f"select id, {sql(row['profissional_id'])} from public.auth_users "
                    f"where username={sql(email)} on conflict (user_id) do update set "
                    "profissional_id=excluded.profissional_id;\n"
                )
            imported_users += 1

        for table in (
            "pacientes", "especialidades", "profissionais", "convenios",
            "formas_pagamento", "consultas", "bloqueios_agenda", "pagamentos",
        ):
            out.write(
                f"select setval(pg_get_serial_sequence('public.{table}', 'id'), "
                f"coalesce((select max(id) from public.{table}), 1), true);\n"
            )

        out.write(
            "\ninsert into public.auditoria "
            "(modulo, acao, entidade, detalhes) values "
            f"('Migração', 'Importação do banco Vivaclin V5.6', 'banco_legado', "
            f"jsonb_build_object('usuarios_importados', {imported_users}, "
            f"'usuarios_sem_email_valido', {skipped_users}, "
            f"'registros_pendentes', {len(pending_records)}));\n\ncommit;\n"
        )

    print(f"Arquivo privado gerado: {args.output}")
    print(f"Usuários importados: {imported_users}; sem e-mail válido: {skipped_users}")
    print(f"Registros preservados como pendência: {len(pending_records)}")


if __name__ == "__main__":
    main()
