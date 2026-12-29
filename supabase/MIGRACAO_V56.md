# Migração do banco Vivaclin V5.6

## Arquivos

- `schema.sql`: autenticação, sessões, recuperação de senha e estado de compatibilidade.
- `schema_structured.sql`: tabelas clínicas e administrativas normalizadas.
- `scripts/migrate-sqlite-to-supabase.py`: conversor local do SQLite legado.

O arquivo de dados gerado pelo conversor contém informações pessoais e clínicas.
Ele não pode ser enviado ao GitHub.

## Ordem na homologação

1. Faça backup do projeto Supabase.
2. Execute `schema.sql` no SQL Editor.
3. Execute `schema_structured.sql` no SQL Editor.
4. Execute `MIGRACAO_GRANTS_SERVICE_ROLE_V32.sql` para garantir os privilégios explícitos exigidos em projetos, branches e resets recentes.
5. Gere localmente o arquivo privado de importação:

   ```bash
   python scripts/migrate-sqlite-to-supabase.py \
     caminho/vivaclin_homologacao.sqlite \
     supabase/private/import_v56_dados.sql
   ```

6. Execute `supabase/private/import_v56_dados.sql` no SQL Editor.
7. Confira os quantitativos e os relacionamentos.
8. Faça um novo deploy da homologação.

## Conferência mínima

```sql
select 'pacientes' as tabela, count(*) from public.pacientes
union all select 'consultas', count(*) from public.consultas
union all select 'pagamentos', count(*) from public.pagamentos
union all select 'profissionais', count(*) from public.profissionais
union all select 'convenios', count(*) from public.convenios
union all select 'especialidades', count(*) from public.especialidades;
```

Resultado esperado do banco recebido:

- 42 pacientes
- 51 consultas estruturadas e 3 consultas sem data preservadas como pendência
- 51 pagamentos estruturados e 3 pagamentos vinculados preservados como pendência
- 4 profissionais
- 13 convênios
- 13 especialidades

O banco legado contém quatro horários históricos sobrepostos. Eles são
preservados para não eliminar registros, mas o sistema continua impedindo novas
sobreposições.

Três consultas do banco legado não possuem data nem horário. Elas e seus três
pagamentos vinculados são preservados em `pendencias_migracao` para saneamento
manual, sem criação de datas clínicas fictícias.

Os usuários que tiverem e-mail válido são importados sem uma senha inicial
conhecida. O Administrador deve usar **Resetar senha** para gerar e entregar uma
senha provisória individual; o usuário deverá alterá-la no primeiro acesso.
Senhas em texto puro do banco antigo não são importadas.
