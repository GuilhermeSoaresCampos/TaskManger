import { useEffect, useState, type FormEvent } from "react";
import "./App.css";

type Priority = "Baixa" | "Média" | "Alta";
type Filter = "Todas" | "Pendentes" | "Concluídas";
type AuthMode = "login" | "register";
type AuthUser = {
  name: string;
  email: string;
};
type StoredAccount = AuthUser & {
  salt: string;
  passwordHash: string;
};
type SavedSession = {
  user: AuthUser | null;
  error: string | null;
};

type Task = {
  id: number;
  title: string;
  completed: boolean;
  priority: Priority;
};

type LoadResult = {
  tasks: Task[];
  error: string | null;
};

const STORAGE_KEY = "taskmanager.tasks";
const ACCOUNT_KEY = "taskmanager.account.v1";
const SESSION_KEY = "taskmanager.session.v1";
const PRIORITIES: Priority[] = ["Baixa", "Média", "Alta"];
const PBKDF2_ITERATIONS = 600_000;

const initialTasks: Task[] = [
  { id: 1, title: "Desenvolver tela de login", completed: false, priority: "Alta" },
  { id: 2, title: "Criar API de usuários", completed: true, priority: "Média" },
  { id: 3, title: "Corrigir formulário de cadastro", completed: false, priority: "Baixa" },
];

function parseAccount(value: string | null): StoredAccount | null {
  if (!value) return null;

  try {
    const account: unknown = JSON.parse(value);
    if (
      typeof account === "object" &&
      account !== null &&
      "name" in account &&
      typeof account.name === "string" &&
      "email" in account &&
      typeof account.email === "string" &&
      "salt" in account &&
      typeof account.salt === "string" &&
      "passwordHash" in account &&
      typeof account.passwordHash === "string"
    ) {
      return {
        name: account.name,
        email: account.email,
        salt: account.salt,
        passwordHash: account.passwordHash,
      };
    }
  } catch {
    return null;
  }

  return null;
}

function loadSavedSession(): SavedSession {
  try {
    const account = parseAccount(window.localStorage.getItem(ACCOUNT_KEY));
    const sessionEmail = window.localStorage.getItem(SESSION_KEY);
    if (account && sessionEmail === account.email) {
      return { user: { name: account.name, email: account.email }, error: null };
    }
    return { user: null, error: null };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro desconhecido.";
    return {
      user: null,
      error: `Não foi possível recuperar a sessão salva: ${message}`,
    };
  }
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function hexToBytes(value: string): Uint8Array<ArrayBuffer> {
  if (!/^(?:[0-9a-f]{2})+$/i.test(value)) {
    throw new Error("Os dados de autenticação salvos estão inválidos.");
  }
  const pairs = value.match(/.{2}/g);
  if (!pairs) {
    throw new Error("Os dados de autenticação salvos estão inválidos.");
  }
  return new Uint8Array(pairs.map((byte) => Number.parseInt(byte, 16)));
}

async function hashPassword(
  password: string,
  salt: Uint8Array<ArrayBuffer>,
): Promise<string> {
  if (!globalThis.crypto?.subtle) {
    throw new Error("A autenticação segura requer HTTPS ou localhost neste navegador.");
  }

  const key = await globalThis.crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const derivedBits = await globalThis.crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations: PBKDF2_ITERATIONS, hash: "SHA-256" },
    key,
    256,
  );
  return bytesToHex(new Uint8Array(derivedBits));
}

function hashesMatch(first: string, second: string): boolean {
  if (first.length !== second.length) return false;

  let difference = 0;
  for (let index = 0; index < first.length; index += 1) {
    difference |= first.charCodeAt(index) ^ second.charCodeAt(index);
  }
  return difference === 0;
}

async function registerAccount(
  name: string,
  email: string,
  password: string,
): Promise<AuthUser> {
  const existingAccount = parseAccount(window.localStorage.getItem(ACCOUNT_KEY));
  if (existingAccount) {
    throw new Error("Já existe uma conta neste dispositivo.");
  }
  if (!globalThis.crypto?.getRandomValues) {
    throw new Error("Este navegador não permite criar uma conta com segurança.");
  }

  const salt = globalThis.crypto.getRandomValues(new Uint8Array(new ArrayBuffer(16)));
  const account: StoredAccount = {
    name: name.trim(),
    email: email.trim().toLowerCase(),
    salt: bytesToHex(salt),
    passwordHash: await hashPassword(password, salt),
  };

  window.localStorage.setItem(ACCOUNT_KEY, JSON.stringify(account));
  window.localStorage.setItem(SESSION_KEY, account.email);
  return { name: account.name, email: account.email };
}

async function authenticateAccount(email: string, password: string): Promise<AuthUser> {
  const account = parseAccount(window.localStorage.getItem(ACCOUNT_KEY));
  const normalizedEmail = email.trim().toLowerCase();
  if (!account || account.email !== normalizedEmail) {
    throw new Error("Email ou senha incorretos.");
  }

  const submittedHash = await hashPassword(password, hexToBytes(account.salt));
  if (!hashesMatch(submittedHash, account.passwordHash)) {
    throw new Error("Email ou senha incorretos.");
  }

  window.localStorage.setItem(SESSION_KEY, account.email);
  return { name: account.name, email: account.email };
}

function signOutAccount() {
  window.localStorage.removeItem(SESSION_KEY);
}

function isPriority(value: unknown): value is Priority {
  return value === "Baixa" || value === "Média" || value === "Alta";
}

function loadTasks(): LoadResult {
  try {
    const storedTasks = window.localStorage.getItem(STORAGE_KEY);
    if (storedTasks === null) {
      return { tasks: initialTasks, error: null };
    }

    const parsed: unknown = JSON.parse(storedTasks);
    if (!Array.isArray(parsed)) {
      throw new Error("Os dados salvos não estão no formato esperado.");
    }

    const tasks = parsed.map((item: unknown) => {
      if (
        typeof item !== "object" ||
        item === null ||
        !("id" in item) ||
        typeof item.id !== "number" ||
        !("title" in item) ||
        typeof item.title !== "string" ||
        !("completed" in item) ||
        typeof item.completed !== "boolean"
      ) {
        throw new Error("Uma ou mais tarefas salvas são inválidas.");
      }

      const priority =
        "priority" in item && isPriority(item.priority) ? item.priority : "Média";

      return {
        id: item.id,
        title: item.title,
        completed: item.completed,
        priority,
      };
    });

    return { tasks, error: null };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Não foi possível ler os dados.";
    return {
      tasks: initialTasks,
      error: `Não foi possível recuperar as tarefas do navegador: ${message}`,
    };
  }
}

function DashboardCard({
  label,
  value,
  variant,
}: {
  label: string;
  value: number;
  variant: "total" | "pending" | "completed";
}) {
  return (
    <article className={`dashboard-card dashboard-card--${variant}`}>
      <span className="dashboard-card__label">{label}</span>
      <strong className="dashboard-card__value">{value}</strong>
    </article>
  );
}

function TaskItem({
  task,
  editing,
  editTitle,
  onEditTitleChange,
  onToggle,
  onStartEditing,
  onSaveEditing,
  onCancelEditing,
  onDelete,
}: {
  task: Task;
  editing: boolean;
  editTitle: string;
  onEditTitleChange: (value: string) => void;
  onToggle: () => void;
  onStartEditing: () => void;
  onSaveEditing: () => void;
  onCancelEditing: () => void;
  onDelete: () => void;
}) {
  return (
    <article className={`task-item${task.completed ? " task-item--completed" : ""}`}>
      <button
        className={`task-check${task.completed ? " task-check--checked" : ""}`}
        type="button"
        onClick={onToggle}
        aria-label={task.completed ? `Reabrir ${task.title}` : `Concluir ${task.title}`}
        aria-pressed={task.completed}
      >
        {task.completed ? "✓" : ""}
      </button>

      <div className="task-item__content">
        {editing ? (
          <form
            className="task-edit-form"
            onSubmit={(event: FormEvent<HTMLFormElement>) => {
              event.preventDefault();
              onSaveEditing();
            }}
          >
            <input
              className="text-input task-edit-form__input"
              type="text"
              value={editTitle}
              onChange={(event) => onEditTitleChange(event.target.value)}
              maxLength={120}
              aria-label="Editar título da tarefa"
              autoFocus
            />
            <button className="button button--primary button--small" type="submit">
              Salvar
            </button>
            <button className="button button--quiet button--small" type="button" onClick={onCancelEditing}>
              Cancelar
            </button>
          </form>
        ) : (
          <>
            <h3 className="task-item__title">{task.title}</h3>
            <div className="task-item__meta">
              <span className={`priority-badge priority-badge--${task.priority.toLowerCase()}`}>
                Prioridade {task.priority}
              </span>
              <span className="task-item__status">
                {task.completed ? "Concluída" : "Pendente"}
              </span>
            </div>
          </>
        )}
      </div>

      {!editing && (
        <div className="task-item__actions">
          <button className="button button--quiet button--small" type="button" onClick={onStartEditing}>
            Editar
          </button>
          <button className="button button--danger button--small" type="button" onClick={onDelete}>
            Excluir
          </button>
        </div>
      )}
    </article>
  );
}

function AuthScreen({
  initialError,
  onAuthenticated,
}: {
  initialError: string | null;
  onAuthenticated: (user: AuthUser) => void;
}) {
  const [mode, setMode] = useState<AuthMode>("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState(initialError ?? "");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isRegistering = mode === "register";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const normalizedEmail = email.trim();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setError("Informe um email válido.");
      return;
    }
    if (password.length < 8) {
      setError("A senha precisa ter pelo menos 8 caracteres.");
      return;
    }
    if (isRegistering && !name.trim()) {
      setError("Informe seu nome.");
      return;
    }
    if (isRegistering && password !== confirmation) {
      setError("As senhas não coincidem.");
      return;
    }

    setIsSubmitting(true);
    try {
      const authenticatedUser = isRegistering
        ? await registerAccount(name, normalizedEmail, password)
        : await authenticateAccount(normalizedEmail, password);
      onAuthenticated(authenticatedUser);
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Não foi possível concluir. Tente novamente.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  function changeMode(nextMode: AuthMode) {
    setMode(nextMode);
    setError("");
  }

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="auth-title">
        <a className="brand auth-brand" href="#" aria-label="TaskManager">
          <span className="brand__mark" aria-hidden="true">✓</span>
          <span>Task<span className="brand__accent">Manager</span></span>
        </a>

        <div className="auth-heading">
          <p className="eyebrow">SUA ROTINA, NO SEU CONTROLE</p>
          <h1 id="auth-title">{isRegistering ? "Crie sua conta." : "Bem-vindo de volta."}</h1>
          <p>
            {isRegistering
              ? "Crie uma conta para começar a organizar suas tarefas."
              : "Entre para continuar organizando suas tarefas."}
          </p>
        </div>

        <div className="auth-mode-switch" role="tablist" aria-label="Acesso à conta">
          <button
            className={`auth-mode-button${!isRegistering ? " auth-mode-button--active" : ""}`}
            type="button"
            role="tab"
            aria-selected={!isRegistering}
            onClick={() => changeMode("login")}
          >
            Entrar
          </button>
          <button
            className={`auth-mode-button${isRegistering ? " auth-mode-button--active" : ""}`}
            type="button"
            role="tab"
            aria-selected={isRegistering}
            onClick={() => changeMode("register")}
          >
            Criar conta
          </button>
        </div>

        <form className="auth-form" onSubmit={handleSubmit}>
          {isRegistering && (
            <label className="field">
              <span className="field__label">NOME</span>
              <input
                className="text-input"
                type="text"
                autoComplete="name"
                placeholder="Como podemos te chamar?"
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={80}
              />
            </label>
          )}

          <label className="field">
            <span className="field__label">EMAIL</span>
            <input
              className="text-input"
              type="email"
              autoComplete="email"
              autoCapitalize="none"
              placeholder="voce@exemplo.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </label>

          <label className="field">
            <span className="field__label">SENHA</span>
            <input
              className="text-input"
              type="password"
              autoComplete={isRegistering ? "new-password" : "current-password"}
              placeholder="Mínimo de 8 caracteres"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              minLength={8}
              required
            />
          </label>

          {isRegistering && (
            <label className="field">
              <span className="field__label">CONFIRMAR SENHA</span>
              <input
                className="text-input"
                type="password"
                autoComplete="new-password"
                placeholder="Digite a senha novamente"
                value={confirmation}
                onChange={(event) => setConfirmation(event.target.value)}
                minLength={8}
                required
              />
            </label>
          )}

          {error && <p className="message message--error" role="alert">{error}</p>}

          <button
            className="button button--primary auth-submit"
            type="submit"
            disabled={isSubmitting}
          >
            {isSubmitting
              ? "Aguarde..."
              : isRegistering
                ? "Criar minha conta"
                : "Entrar na conta"}
          </button>
        </form>

        <p className="auth-note">
          A senha é armazenada como hash no navegador. Esta conta é local a este dispositivo.
        </p>
      </section>
    </main>
  );
}

export default function App() {
  const [{ tasks: savedTasks, error: loadError }] = useState(loadTasks);
  const [{ user: savedUser, error: sessionError }] = useState(loadSavedSession);
  const [user, setUser] = useState<AuthUser | null>(savedUser);
  const [authError, setAuthError] = useState<string | null>(sessionError);
  const [tasks, setTasks] = useState<Task[]>(savedTasks);
  const [storageError, setStorageError] = useState<string | null>(loadError);
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState<Priority>("Média");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("Todas");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [validationError, setValidationError] = useState("");

  useEffect(() => {
    if (!user || storageError !== null) {
      return;
    }

    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Erro desconhecido.";
      // Report write failures in the UI from the persistence effect.
      // oxlint-disable-next-line react/set-state-in-effect
      setStorageError(`Não foi possível salvar as tarefas no navegador: ${message}`);
    }
  }, [tasks, storageError, user]);

  const totalCount = tasks.length;
  const completedCount = tasks.filter((task) => task.completed).length;
  const pendingCount = totalCount - completedCount;
  const visibleTasks = tasks.filter((task) => {
    const matchesSearch = task.title
      .toLocaleLowerCase("pt-BR")
      .startsWith(search.trim().toLocaleLowerCase("pt-BR"));
    const matchesFilter =
      filter === "Todas" ||
      (filter === "Pendentes" && !task.completed) ||
      (filter === "Concluídas" && task.completed);
    return matchesSearch && matchesFilter;
  });

  function addTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setValidationError("Digite um título para a tarefa.");
      return;
    }

    setTasks((currentTasks) => [
      ...currentTasks,
      {
        id: Date.now(),
        title: trimmedTitle,
        completed: false,
        priority,
      },
    ]);
    setTitle("");
    setPriority("Média");
    setValidationError("");
    setStorageError(null);
  }

  function toggleTask(id: number) {
    setTasks((currentTasks) =>
      currentTasks.map((task) =>
        task.id === id ? { ...task, completed: !task.completed } : task,
      ),
    );
    setStorageError(null);
  }

  function startEditing(task: Task) {
    setEditingId(task.id);
    setEditTitle(task.title);
    setValidationError("");
  }

  function saveEditing() {
    const trimmedTitle = editTitle.trim();
    if (!trimmedTitle) {
      setValidationError("O título da tarefa não pode ficar vazio.");
      return;
    }

    setTasks((currentTasks) =>
      currentTasks.map((task) =>
        task.id === editingId ? { ...task, title: trimmedTitle } : task,
      ),
    );
    setEditingId(null);
    setEditTitle("");
    setValidationError("");
    setStorageError(null);
  }

  function deleteTask(task: Task) {
    if (!window.confirm(`Tem certeza de que deseja excluir "${task.title}"?`)) {
      return;
    }

    setTasks((currentTasks) => currentTasks.filter((item) => item.id !== task.id));
    setStorageError(null);
  }

  function signOut() {
    try {
      signOutAccount();
      setUser(null);
      setAuthError(null);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Erro desconhecido.";
      setAuthError(`Não foi possível encerrar a sessão: ${message}`);
    }
  }

  if (!user) {
    return (
      <AuthScreen
        initialError={authError}
        onAuthenticated={(authenticatedUser) => {
          setUser(authenticatedUser);
          setAuthError(null);
        }}
      />
    );
  }

  return (
    <main className="app-shell">
      <header className="app-header">
        <a className="brand" href="#" aria-label="TaskManager - início">
          <span className="brand__mark" aria-hidden="true">✓</span>
          <span>Task<span className="brand__accent">Manager</span></span>
        </a>
        <div className="account-summary">
          <span className="account-avatar" aria-hidden="true">
            {user.name.charAt(0).toLocaleUpperCase("pt-BR")}
          </span>
          <span className="account-summary__user">
            <strong>{user.name}</strong>
            <span>{user.email}</span>
          </span>
          <button className="button button--quiet button--small" type="button" onClick={signOut}>
            Sair
          </button>
        </div>
      </header>

      <section className="welcome">
        <div>
          <p className="eyebrow">SEU ESPAÇO DE PRODUTIVIDADE</p>
          <h1>Faça acontecer.</h1>
          <p className="welcome__description">Acompanhe suas tarefas e mantenha o foco no que importa.</p>
        </div>
        <span className="welcome__decoration" aria-hidden="true">✦</span>
      </section>

      <section className="dashboard" aria-label="Resumo das tarefas">
        <DashboardCard label="Total de tarefas" value={totalCount} variant="total" />
        <DashboardCard label="Pendentes" value={pendingCount} variant="pending" />
        <DashboardCard label="Concluídas" value={completedCount} variant="completed" />
      </section>

      <section className="panel create-panel">
        <div className="section-heading">
          <div>
            <p className="eyebrow">VAMOS COMEÇAR</p>
            <h2>Nova tarefa</h2>
          </div>
          <span className="section-heading__icon" aria-hidden="true">＋</span>
        </div>

        <form className="create-form" onSubmit={addTask}>
          <label className="field field--title">
            <span className="field__label">Título da tarefa</span>
            <input
              className="text-input"
              type="text"
              placeholder="Ex.: Preparar apresentação..."
              value={title}
              onChange={(event) => {
                setTitle(event.target.value);
                if (validationError) setValidationError("");
              }}
              maxLength={120}
            />
          </label>
          <label className="field field--priority">
            <span className="field__label">Prioridade</span>
            <select
              className="text-input select-input"
              value={priority}
              onChange={(event) => {
                if (isPriority(event.target.value)) {
                  setPriority(event.target.value);
                }
              }}
            >
              {PRIORITIES.map((option) => (
                <option key={option} value={option}>{option}</option>
              ))}
            </select>
          </label>
          <button className="button button--primary create-form__submit" type="submit">
            <span aria-hidden="true">＋</span> Adicionar tarefa
          </button>
        </form>
        {validationError && editingId === null && (
          <p className="message message--error" role="alert">{validationError}</p>
        )}
      </section>

      <section className="panel tasks-panel">
        <div className="tasks-heading">
          <div>
            <p className="eyebrow">SEU PLANEJAMENTO</p>
            <h2>Minhas tarefas <span className="count-pill">{totalCount}</span></h2>
          </div>
        </div>

        <div className="task-tools">
          <label className="search-field">
            <span className="search-field__icon" aria-hidden="true">⌕</span>
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Pesquisar tarefas..."
              aria-label="Pesquisar tarefas pelo título"
            />
          </label>
          <div className="filter-tabs" role="group" aria-label="Filtrar tarefas">
            {(["Todas", "Pendentes", "Concluídas"] as Filter[]).map((option) => (
              <button
                className={`filter-tab${filter === option ? " filter-tab--active" : ""}`}
                key={option}
                type="button"
                onClick={() => setFilter(option)}
                aria-pressed={filter === option}
              >
                {option}
              </button>
            ))}
          </div>
        </div>
        {validationError && editingId !== null && (
          <p className="message message--error" role="alert">{validationError}</p>
        )}

        {storageError && (
          <div className="message message--error storage-message" role="alert">
            {storageError} As alterações desta sessão continuam disponíveis, mas podem não ser mantidas ao fechar a página.
          </div>
        )}
        <div className="task-list" aria-live="polite">
          {visibleTasks.length > 0 ? (
            visibleTasks.map((task) => (
              <TaskItem
                key={task.id}
                task={task}
                editing={editingId === task.id}
                editTitle={editTitle}
                onEditTitleChange={(value) => {
                  setEditTitle(value);
                  if (validationError) setValidationError("");
                }}
                onToggle={() => toggleTask(task.id)}
                onStartEditing={() => startEditing(task)}
                onSaveEditing={saveEditing}
                onCancelEditing={() => {
                  setEditingId(null);
                  setEditTitle("");
                  setValidationError("");
                }}
                onDelete={() => deleteTask(task)}
              />
            ))
          ) : (
            <div className="empty-state">
              <span className="empty-state__icon" aria-hidden="true">☀</span>
              <h3>{search || filter !== "Todas" ? "Nenhuma tarefa encontrada" : "Tudo começa com uma tarefa"}</h3>
              <p>
                {search || filter !== "Todas"
                  ? "Tente mudar a pesquisa ou selecionar outro filtro."
                  : "Adicione uma tarefa acima para começar a organizar seu dia."}
              </p>
            </div>
          )}
        </div>
      </section>

      <footer className="app-footer">
        <span>TaskManager</span>
        <span>Suas tarefas são salvas neste dispositivo.</span>
      </footer>
    </main>
  );
}
