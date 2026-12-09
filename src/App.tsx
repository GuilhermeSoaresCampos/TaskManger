import { useEffect, useState, type FormEvent } from "react";
import "./App.css";

type Priority = "Baixa" | "Média" | "Alta";
type Filter = "Todas" | "Pendentes" | "Concluídas";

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
const PRIORITIES: Priority[] = ["Baixa", "Média", "Alta"];

const initialTasks: Task[] = [
  { id: 1, title: "Desenvolver tela de login", completed: false, priority: "Alta" },
  { id: 2, title: "Criar API de usuários", completed: true, priority: "Média" },
  { id: 3, title: "Corrigir formulário de cadastro", completed: false, priority: "Baixa" },
];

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

export default function App() {
  const [{ tasks: savedTasks, error: loadError }] = useState(loadTasks);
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
    if (storageError !== null) {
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
  }, [tasks, storageError]);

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

  return (
    <main className="app-shell">
      <header className="app-header">
        <a className="brand" href="#" aria-label="TaskManager - início">
          <span className="brand__mark" aria-hidden="true">✓</span>
          <span>Task<span className="brand__accent">Manager</span></span>
        </a>
        <p className="app-header__caption">Organize seu dia, uma tarefa de cada vez.</p>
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
