---
trigger: always_on
description: Nunca rodar build, check ou comandos de verificação após editar arquivos; o usuário gerencia o dev server e decide quando buildar.
---

# Não rodar build ou checks

- **Jamais execute** `npm run build`, `vite build`, `npm run check`, `svelte-check` ou comandos de lint/checagem após fazer alterações no código.
- O usuário mantém o dev server rodando e escolhe manualmente quando deseja rodar build ou verificações.
- Aplique as edições diretamente com `edit_file` / `write_file` e informe o resultado de forma direta, sem rodar builds para testar.
