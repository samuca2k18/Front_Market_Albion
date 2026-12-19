import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GuestRoute } from "../components/routing/GuestRoute";

const authState = { isAuthenticated: false, isBootstrapping: false };

vi.mock("../hooks/useAuth", () => ({
  useAuth: () => authState,
}));

const HINT_KEY = "albion_market_session_hint";

// localStorage em memória: no Node 22+ o global do próprio Node pode esconder o do jsdom.
function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (key) => (data.has(key) ? data.get(key)! : null),
    key: (index) => Array.from(data.keys())[index] ?? null,
    removeItem: (key) => {
      data.delete(key);
    },
    setItem: (key, value) => {
      data.set(key, String(value));
    },
  };
}

function renderAt(path = "/") {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route element={<GuestRoute />}>
          <Route index element={<p>pagina inicial</p>} />
        </Route>
        <Route path="dashboard" element={<p>dashboard</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("GuestRoute", () => {
  beforeEach(() => {
    authState.isAuthenticated = false;
    authState.isBootstrapping = false;
    vi.stubGlobal("localStorage", memoryStorage());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("mostra a página na hora para quem chega pela primeira vez, mesmo com o /refresh pendente", () => {
    authState.isBootstrapping = true;
    renderAt();
    expect(screen.getByText("pagina inicial")).toBeInTheDocument();
  });

  it("segura a tela enquanto restaura a sessão de quem já tinha login neste navegador", () => {
    localStorage.setItem(HINT_KEY, "1");
    authState.isBootstrapping = true;
    renderAt();
    expect(screen.queryByText("pagina inicial")).not.toBeInTheDocument();
    expect(screen.queryByText("dashboard")).not.toBeInTheDocument();
  });

  it("manda para o dashboard quando a sessão está ativa", () => {
    authState.isAuthenticated = true;
    renderAt();
    expect(screen.getByText("dashboard")).toBeInTheDocument();
  });
});
