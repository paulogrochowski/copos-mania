"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { API_URL, apiFetch, CommandResponse, StoredFile, Task, User } from "../lib/api";

type AuthPayload = { access_token: string; user: User };

export default function Home() {
  const [token, setToken] = useState<string>("");
  const [user, setUser] = useState<User | null>(null);
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("ilha@example.com");
  const [name, setName] = useState("Morador da Ilha");
  const [password, setPassword] = useState("senha-segura");
  const [prompt, setPrompt] = useState("Liste três formas de organizar minha rotina hoje.");
  const [provider, setProvider] = useState("ollama");
  const [answer, setAnswer] = useState<CommandResponse | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDescription, setTaskDescription] = useState("");
  const [files, setFiles] = useState<StoredFile[]>([]);
  const [message, setMessage] = useState("");
  const [isRecording, setIsRecording] = useState(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);

  useEffect(() => {
    const savedToken = localStorage.getItem("jarvis-token");
    if (savedToken) {
      setToken(savedToken);
      apiFetch<User>("/auth/me", savedToken)
        .then(setUser)
        .catch(() => localStorage.removeItem("jarvis-token"));
    }
  }, []);

  useEffect(() => {
    if (token) {
      refreshData(token);
    }
  }, [token]);

  async function refreshData(authToken = token) {
    const [nextTasks, nextFiles] = await Promise.all([
      apiFetch<Task[]>("/tasks", authToken),
      apiFetch<StoredFile[]>("/files", authToken),
    ]);
    setTasks(nextTasks);
    setFiles(nextFiles);
  }

  async function submitAuth(event: FormEvent) {
    event.preventDefault();
    setMessage("");
    try {
      const payload = authMode === "register" ? { name, email, password } : { email, password };
      const data = await apiFetch<AuthPayload>(`/auth/${authMode}`, undefined, {
        method: "POST",
        body: JSON.stringify(payload),
      });
      localStorage.setItem("jarvis-token", data.access_token);
      setToken(data.access_token);
      setUser(data.user);
    } catch (error) {
      setMessage((error as Error).message);
    }
  }

  async function executeCommand(event?: FormEvent) {
    event?.preventDefault();
    setMessage("Executando comando...");
    try {
      const data = await apiFetch<CommandResponse>("/commands", token, {
        method: "POST",
        body: JSON.stringify({ prompt, provider }),
      });
      setAnswer(data);
      setMessage("Comando concluído.");
    } catch (error) {
      setMessage((error as Error).message);
    }
  }

  async function createTask(event: FormEvent) {
    event.preventDefault();
    await apiFetch<Task>("/tasks", token, {
      method: "POST",
      body: JSON.stringify({ title: taskTitle, description: taskDescription }),
    });
    setTaskTitle("");
    setTaskDescription("");
    await refreshData();
  }

  async function toggleTask(task: Task) {
    await apiFetch<Task>(`/tasks/${task.id}`, token, {
      method: "PATCH",
      body: JSON.stringify({ completed: !task.completed }),
    });
    await refreshData();
  }

  async function deleteTask(taskId: number) {
    await apiFetch(`/tasks/${taskId}`, token, { method: "DELETE" });
    await refreshData();
  }

  async function uploadFile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await apiFetch<StoredFile>("/files", token, { method: "POST", body: form });
    event.currentTarget.reset();
    await refreshData();
  }

  async function downloadFile(file: StoredFile) {
    const response = await fetch(`${API_URL}/files/${file.id}/download`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!response.ok) {
      const data = await response.json().catch(() => ({ detail: "Falha ao baixar arquivo." }));
      throw new Error(data.detail);
    }
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = file.original_name;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function deleteFile(fileId: number) {
    await apiFetch(`/files/${fileId}`, token, { method: "DELETE" });
    await refreshData();
  }

  async function startVoiceCommand() {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    chunksRef.current = [];
    const recorder = new MediaRecorder(stream);
    recorder.ondataavailable = (event) => chunksRef.current.push(event.data);
    recorder.onstop = async () => {
      stream.getTracks().forEach((track) => track.stop());
      const blob = new Blob(chunksRef.current, { type: "audio/webm" });
      const form = new FormData();
      form.append("audio", blob, "comando.webm");
      setMessage("Transcrevendo voz com Whisper...");
      try {
        const response = await fetch(`${API_URL}/commands/voice?provider=${provider}&execute=true`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          body: form,
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.detail ?? "Falha no comando de voz.");
        setPrompt(data.text);
        setAnswer(data.command);
        setMessage("Comando de voz concluído.");
      } catch (error) {
        setMessage((error as Error).message);
      }
    };
    recorderRef.current = recorder;
    recorder.start();
    setIsRecording(true);
  }

  function stopVoiceCommand() {
    recorderRef.current?.stop();
    setIsRecording(false);
  }

  function logout() {
    localStorage.removeItem("jarvis-token");
    setToken("");
    setUser(null);
  }

  if (!user) {
    return (
      <main className="container">
        <section className="card" style={{ maxWidth: 520, margin: "4rem auto" }}>
          <span className="badge">Jarvis-da-Ilha</span>
          <h1>Seu assistente local na ilha</h1>
          <p className="muted">Entre ou crie uma conta para acessar comandos, tarefas, arquivos, Ollama, OpenAI e voz com Whisper.</p>
          <form className="stack" onSubmit={submitAuth}>
            <div className="row">
              <button type="button" className={authMode === "login" ? "" : "secondary"} onClick={() => setAuthMode("login")}>Login</button>
              <button type="button" className={authMode === "register" ? "" : "secondary"} onClick={() => setAuthMode("register")}>Cadastro</button>
            </div>
            {authMode === "register" && <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nome" />}
            <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="E-mail" type="email" />
            <input value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Senha" type="password" />
            <button type="submit">Acessar painel</button>
            {message && <p className="muted">{message}</p>}
          </form>
        </section>
      </main>
    );
  }

  return (
    <main className="container">
      <header className="header">
        <div>
          <span className="badge">Online local</span>
          <h1>Jarvis-da-Ilha</h1>
          <p className="muted">Olá, {user.name}. API: {API_URL}</p>
        </div>
        <button className="secondary" onClick={logout}>Sair</button>
      </header>

      <section className="grid">
        <article className="card stack">
          <h2>Painel de comandos</h2>
          <form className="stack" onSubmit={executeCommand}>
            <select value={provider} onChange={(e) => setProvider(e.target.value)}>
              <option value="ollama">Ollama local</option>
              <option value="openai">OpenAI API</option>
            </select>
            <textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} />
            <div className="row">
              <button type="submit">Executar</button>
              <button type="button" className="secondary" onClick={isRecording ? stopVoiceCommand : startVoiceCommand}>
                {isRecording ? "Parar gravação" : "Comando por voz"}
              </button>
            </div>
          </form>
          {message && <p className="muted">{message}</p>}
          <div className="response">{answer ? `[${answer.provider}/${answer.model}]\n${answer.answer}` : "A resposta aparecerá aqui."}</div>
        </article>

        <article className="card stack">
          <h2>Tarefas</h2>
          <form className="stack" onSubmit={createTask}>
            <input value={taskTitle} onChange={(e) => setTaskTitle(e.target.value)} placeholder="Título da tarefa" />
            <textarea value={taskDescription} onChange={(e) => setTaskDescription(e.target.value)} placeholder="Descrição opcional" />
            <button type="submit">Adicionar tarefa</button>
          </form>
          <ul className="list">
            {tasks.map((task) => (
              <li className="item" key={task.id}>
                <div className="row" style={{ justifyContent: "space-between" }}>
                  <strong>{task.completed ? "✅ " : "⬜ "}{task.title}</strong>
                  <div className="row">
                    <button className="secondary" onClick={() => toggleTask(task)}>Alternar</button>
                    <button className="danger" onClick={() => deleteTask(task.id)}>Excluir</button>
                  </div>
                </div>
                {task.description && <p className="muted">{task.description}</p>}
              </li>
            ))}
          </ul>
        </article>

        <article className="card stack">
          <h2>Arquivos</h2>
          <form className="stack" onSubmit={uploadFile}>
            <input name="upload" type="file" />
            <button type="submit">Enviar arquivo</button>
          </form>
          <ul className="list">
            {files.map((file) => (
              <li className="item" key={file.id}>
                <strong>{file.original_name}</strong>
                <p className="muted">{Math.round(file.size / 1024)} KB</p>
                <div className="row">
                  <button className="secondary" onClick={() => downloadFile(file)}>Baixar</button>
                  <button className="danger" onClick={() => deleteFile(file.id)}>Excluir</button>
                </div>
              </li>
            ))}
          </ul>
        </article>
      </section>
    </main>
  );
}
