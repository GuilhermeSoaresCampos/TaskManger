# TaskManager

Aplicação de gerenciamento de tarefas feita com React, TypeScript e Vite.

## Funcionalidades

- Criar tarefas com prioridade baixa, média ou alta.
- Concluir, reabrir, editar e excluir tarefas (com confirmação).
- Filtrar por todas, pendentes ou concluídas e pesquisar pelo título em tempo real.
- Acompanhar os totais de tarefas no dashboard.
- Salvar as tarefas automaticamente no LocalStorage do navegador.
- Criar uma conta local, entrar, restaurar a sessão e sair da conta.

As tarefas e a conta são mantidas no dispositivo utilizado. A senha é derivada com PBKDF2 e salva como hash com salt no LocalStorage, nunca em texto puro. Existe uma conta por navegador/dispositivo. Essa autenticação local é adequada para demonstração, mas não substitui autenticação em servidor para proteger dados em produção. Ao abrir o projeto pela primeira vez, uma lista de exemplo é exibida; as alterações seguintes ficam salvas no navegador.

## Desenvolvimento

```bash
npm install
npm run dev
```

Para validar a compilação e os tipos:

```bash
npm run build
```
