-- 0031 — Pipeline de venda completo: Descoberta («novo») → Qualificação →
-- Diagnóstico → Proposta → Negociação → Fecho (Ganho / Perdido).
-- Só acrescenta a fase «diagnostico»; os registos existentes não mudam.

alter table public.deals drop constraint if exists deals_stage_check;
alter table public.deals
  add constraint deals_stage_check
  check (stage in ('novo', 'qualificacao', 'diagnostico', 'proposta', 'negociacao', 'ganho', 'perdido'));
