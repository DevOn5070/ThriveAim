(() => {
  const USERS_KEY = "aim-trainer-users-v2";
  const SESSION_KEY = "aim-trainer-session-v2";
  const REMOTE_SESSION_KEY = "aim-trainer-remote-session-v1";
  const remoteEnabled = () => window.location.protocol === "http:" || window.location.protocol === "https:";
  const encoder = new TextEncoder();
  const toB64 = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes)));
  const fromB64 = (value) => Uint8Array.from(atob(value), (char) => char.charCodeAt(0));

  async function digest(password, salt) {
    const material = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations: 210000, hash: "SHA-256" }, material, 256);
    return toB64(bits);
  }

  const read = (key, fallback) => {
    try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch { return fallback; }
  };
  const write = (key, value) => {
    try { localStorage.setItem(key, JSON.stringify(value)); }
    catch { throw new Error("Le stockage local est indisponible dans ce navigateur."); }
  };
  const guest = () => ({ id: "guest", kind: "guest", displayName: "\u0049nvité" });
  const createId = () => crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${crypto.getRandomValues(new Uint32Array(2)).join("-")}`;
  const current = () => read(SESSION_KEY, null) || guest();
  async function remoteRequest(path, options = {}) {
    const token = localStorage.getItem(REMOTE_SESSION_KEY);
    const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
    if (token) headers.Authorization = `Bearer ${token}`;
    const response = await fetch(`/api${path}`, { ...options, headers });
    const data = response.status === 204 ? {} : await response.json();
    if (!response.ok) throw new Error(data.error || "Le serveur est indisponible.");
    return data;
  }

  window.accountService = {
    getCurrentAccount: current,
    isSignedIn: () => current().kind === "user",
    updateCurrentAccount(profile) {
      const session = current();
      if (session.kind !== "user") return guest();
      const updated = { ...session, ...profile, kind: "user" };
      write(SESSION_KEY, updated);
      return updated;
    },
    async signUp({ displayName, email, password }) {
      if (!globalThis.crypto?.subtle) throw new Error("La création de compte nécessite un navigateur compatible.");
      const cleanName = String(displayName || "").trim();
      const normalized = String(email || "").trim().toLowerCase();
      const cleanPassword = String(password || "");
      if (cleanName.length < 2 || cleanName.length > 24) throw new Error("Le pseudo doit contenir entre 2 et 24 caract\u00e8res.");
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) throw new Error("Entre une adresse email valide.");
      if (cleanPassword.length < 8) throw new Error("Le mot de passe doit contenir au moins 8 caract\u00e8res.");
      if (remoteEnabled()) {
        try {
          const result = await remoteRequest("/auth/signup", { method: "POST", body: JSON.stringify({ displayName: cleanName, email: normalized, password: cleanPassword }) });
          localStorage.setItem(REMOTE_SESSION_KEY, result.token); write(SESSION_KEY, result.user); return result.user;
        } catch (error) { if (error.message !== "Le serveur est indisponible.") throw error; }
      }
      const users = read(USERS_KEY, []);
      if (users.some((user) => user.email === normalized)) throw new Error("Cet email est d\u00e9j\u00e0 utilis\u00e9.");
      const salt = crypto.getRandomValues(new Uint8Array(16));
      const user = {
        id: createId(), kind: "user", displayName: cleanName, email: normalized,
        salt: toB64(salt), passwordHash: await digest(cleanPassword, salt), createdAt: new Date().toISOString(),
      };
      users.push(user);
      write(USERS_KEY, users);
      const session = { id: user.id, kind: "user", displayName: user.displayName, email: user.email };
      write(SESSION_KEY, session);
      return session;
    },
    async signIn({ email, password }) {
      if (!globalThis.crypto?.subtle) throw new Error("La connexion nécessite un navigateur compatible.");
      const normalized = String(email || "").trim().toLowerCase();
      const cleanPassword = String(password || "");
      if (remoteEnabled()) {
        try {
          const result = await remoteRequest("/auth/login", { method: "POST", body: JSON.stringify({ email: normalized, password: cleanPassword }) });
          localStorage.setItem(REMOTE_SESSION_KEY, result.token); write(SESSION_KEY, result.user); return result.user;
        } catch (error) { if (error.message !== "Le serveur est indisponible.") throw error; }
      }
      const user = read(USERS_KEY, []).find((item) => item.email === normalized);
      if (!user || !user.salt || !user.passwordHash || user.passwordHash !== await digest(cleanPassword, fromB64(user.salt))) {
        throw new Error("Email ou mot de passe incorrect.");
      }
      const session = { id: user.id, kind: "user", displayName: user.displayName, email: user.email };
      write(SESSION_KEY, session);
      return session;
    },
    async submitScore(score) {
      if (!remoteEnabled() || !localStorage.getItem(REMOTE_SESSION_KEY)) return false;
      try { await remoteRequest("/scores", { method: "POST", body: JSON.stringify(score) }); return true; } catch { return false; }
    },
    async apiRequest(path, options = {}) {
      if (!remoteEnabled()) throw new Error("Cette fonction nécessite le serveur en ligne.");
      return remoteRequest(path, options);
    },
    signOut() { const token = localStorage.getItem(REMOTE_SESSION_KEY); if (token && remoteEnabled()) void remoteRequest("/auth/logout", { method: "POST" }).catch(() => {}); localStorage.removeItem(REMOTE_SESSION_KEY); localStorage.removeItem(SESSION_KEY); return guest(); },
  };
})();
