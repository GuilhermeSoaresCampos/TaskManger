
import { useState } from "react";

type Task = {
  id: number;
  title: string;
  completed: boolean;
};

export default function App() {
  const [tasks, setTasks] = useState<Task[]>([
    {
      id: 1,
      title: "Desenvolver tela de login",
      completed: false,
    },
    {
      id: 2,
      title: "Criar API de usuários",
      completed: true,
    },
    {
      id: 3,
      title: "Corrigir formulário de cadastro",
      completed: false,
    },
  ]);

  const [title, setTitle] = useState("");

  // Cadastro de tarefas
  function addTask() {
    if (title.trim() === "") {
      alert("Digite uma tarefa!");
      return;
    }

    const newTask: Task = {
      id: Date.now(),
      title: title,
      completed: false,
    };

    setTasks([...tasks, newTask]);
    setTitle("");
  }

  // Alterar status da tarefa
  function toggleTask(id: number) {
    const updatedTasks = tasks.map((task) => {
      if (task.id === id) {
        return {
          ...task,
          completed: !task.completed,
        };
      }

      return task;
    });

    setTasks(updatedTasks);
  }

  // PARTE 1:
  // Criar função para excluirr uma tarefa.

  // PARTE 2:
  // Criar função para editar uma tarefa

  // PARTE 3:
  // Criar filtro para tarefas concluídas e pendentes

  // PARTE 4:
  // Criar pesquisa pelo título da tarefa

  // PARTE 5:
  // Implementar prioridades: baixa, média e alta.

  // PARTE 6:
  // Salvar as tarefas no LocalStorage

  // PARTE 7:
  // Recuperar as tarefas do LocalStorage ao iniciar o sistema.

  // PARTE 8:
  // Criar indicador de tarefas concluídas e pendente

  return (
    <main style={styles.container}>
      <header style={styles.header}>
        <h1>TaskManager</h1>
        <p>Gerenciamento de tarefas</p>
      </header>

      <section style={styles.card}>
        <h2>Nova tarefa</h2>

        <div style={styles.form}>
          <input
            style={styles.input}
            type="text"
            placeholder="Digite uma tarefa..."
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />

          <button
            style={styles.addButton}
            onClick={addTask}
          >
            Adicionar
          </button>
        </div>
      </section>

      <section style={styles.card}>
        <h2>Minhas tarefas</h2>

        {/* TODO 9:
            Criar campo de pesquisa.
        */}

        {/* TODO 10:
            Criar opções de filtro.
        */}

        <div>
          {tasks.map((task) => (
            <article key={task.id} style={styles.task}>
              <div>
                <strong
                  style={{
                    textDecoration: task.completed
                      ? "line-through"
                      : "none",
                  }}
                >
                  {task.title}
                </strong>

                <p>
                  Status:{" "}
                  {task.completed
                    ? "Concluída"
                    : "Pendente"}
                </p>
              </div>

              <div style={styles.actions}>
                <button
                  style={styles.completeButton}
                  onClick={() => toggleTask(task.id)}
                >
                  {task.completed
                    ? "Reabrir"
                    : "Concluir"}
                </button>

                {/* TODO 11:
                    Criar botão de edição.
                */}

                {/* TODO 12:
                    Criar botão de exclusão.
                */}
              </div>
            </article>
          ))}
        </div>
      </section>

      <footer style={styles.footer}>
        TaskManager - Projeto de Desenvolvimento de Sistemas
      </footer>
    </main>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    maxWidth: "850px",
    margin: "40px auto",
    padding: "20px",
    fontFamily: "Arial, sans-serif",
    color: "#1e293b",
  },

  header: {
    marginBottom: "30px",
  },

  card: {
    background: "#ffffff",
    padding: "22px",
    borderRadius: "12px",
    marginBottom: "20px",
    boxShadow: "0 2px 10px rgba(0,0,0,0.08)",
  },

  form: {
    display: "flex",
    gap: "10px",
  },

  input: {
    flex: 1,
    padding: "12px",
    border: "1px solid #cbd5e1",
    borderRadius: "8px",
  },

  addButton: {
    padding: "12px 20px",
    background: "#2563eb",
    color: "#ffffff",
    border: "none",
    borderRadius: "8px",
    cursor: "pointer",
  },

  task: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "15px 0",
    borderBottom: "1px solid #e2e8f0",
    gap: "10px",
  },

  actions: {
    display: "flex",
    gap: "8px",
  },

  completeButton: {
    padding: "8px 12px",
    background: "#dcfce7",
    color: "#166534",
    border: "none",
    borderRadius: "6px",
    cursor: "pointer",
  },

  footer: {
    textAlign: "center",
    padding: "20px",
    color: "#64748b",
    fontSize: "13px",
  },
};
