# Esteira de Deploy — Harmonic

Dois ambientes, cada um com seu próprio backend Supabase (isolados).

## Ambientes

| Ambiente | Branch | Servidor | Frontend | Backend |
|---|---|---|---|---|
| **Sandbox** | `develop` | VPS `177.153.58.207` (vod-serv-03) | `sandbox.harmonic.igrejaabrace.com.br` | `supabase.hglabs.com.br` (VM 106) |
| **Produção** | `main` | `177.153.194.5` (vod-app04) | `harmonic.igrejaabrace.com.br` | `supabase-prod.hglabs.com.br` |

## Fluxo de trabalho

1. Desenvolva e commite na branch **`develop`**.
2. Faça o deploy no **sandbox** e teste:
   ```bash
   # no VPS vod-serv-03:
   bash /opt/harmonic-sandbox/deploy/deploy-sandbox.sh
   ```
3. Validado no sandbox → promova para produção:
   ```bash
   git checkout main && git merge develop && git push origin main
   ```
4. Faça o deploy no **prod**:
   ```bash
   # no servidor novo vod-app04 (via SSH):
   bash /opt/harmonic-app/deploy/deploy-prod.sh
   ```

## Observações

- O arquivo `.env` (que define qual backend o build usa) **não é versionado** —
  cada servidor tem o seu, preservado em `/opt/harmonic-*/`. Os scripts abortam
  se ele sumir, para nunca buildar apontando para o backend errado.
- Cada deploy guarda um backup do diretório publicado (`*.bak-<timestamp>`).
- Migrações de banco (`supabase/migrations/`) devem ser aplicadas primeiro no
  backend de sandbox (VM 106) e só depois no de produção.
