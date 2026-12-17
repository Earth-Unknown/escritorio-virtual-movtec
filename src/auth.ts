// Login com Google (só @movtec.com.br) + perfil salvo na nuvem (Firestore).
// Só liga no site do Firebase (web.app). Em outros endereços (Vercel/local) o app segue sem login.
import type { Profile } from "./office/types";

export const EMAIL_DOMAIN = "movtec.com.br";
export const authAtivo = typeof location !== "undefined" && /\.(web\.app|firebaseapp\.com)$/.test(location.hostname);

export interface Usuario { uid: string; email: string; nome: string }

type Fb = {
  app: import("firebase/app").FirebaseApp;
  auth: import("firebase/auth").Auth;
  db: import("firebase/firestore").Firestore;
  A: typeof import("firebase/auth");
  F: typeof import("firebase/firestore");
};
let fbP: Promise<Fb> | null = null;

function fb(): Promise<Fb> {
  fbP ??= (async () => {
    const [{ initializeApp }, A, F] = await Promise.all([import("firebase/app"), import("firebase/auth"), import("firebase/firestore")]);
    const cfg = await (await fetch("/__/firebase/init.json")).json();
    cfg.databaseURL ??= `https://${cfg.projectId}-default-rtdb.firebaseio.com`;
    const app = initializeApp(cfg);
    return { app, auth: A.getAuth(app), db: F.getFirestore(app), A, F };
  })();
  return fbP;
}

const emailOk = (e?: string | null) => !!e && e.toLowerCase().endsWith("@" + EMAIL_DOMAIN);
const toUser = (u: import("firebase/auth").User): Usuario => ({ uid: u.uid, email: u.email ?? "", nome: u.displayName ?? "" });

/** Usuário já logado (ou null). Lança erro se o Firebase não estiver disponível. */
export async function usuarioAtual(): Promise<Usuario | null> {
  const { auth, A } = await fb();
  await auth.authStateReady();
  const u = auth.currentUser;
  if (u && !emailOk(u.email)) { await A.signOut(auth); return null; }
  return u ? toUser(u) : null;
}

export async function entrarComGoogle(): Promise<Usuario> {
  const { auth, A } = await fb();
  const prov = new A.GoogleAuthProvider();
  prov.setCustomParameters({ hd: EMAIL_DOMAIN, prompt: "select_account" });
  const { user } = await A.signInWithPopup(auth, prov);
  if (!emailOk(user.email)) {
    await A.signOut(auth);
    throw new Error("dominio");
  }
  return toUser(user);
}

export async function sair() {
  const { auth, A } = await fb();
  await A.signOut(auth);
}

export async function carregarPerfil(uid: string): Promise<Partial<Profile> | null> {
  const { db, F } = await fb();
  const s = await F.getDoc(F.doc(db, "perfis", uid));
  return s.exists() ? (s.data() as Partial<Profile>) : null;
}

export async function salvarPerfilNuvem(p: Profile) {
  try {
    const { auth, db, F } = await fb();
    const u = auth.currentUser;
    if (!u) return;
    await F.setDoc(F.doc(db, "perfis", u.uid), { name: p.name, look: p.look, team: p.team, email: u.email, atualizado: Date.now() });
  } catch { /* sem nuvem: segue com o salvo no navegador */ }
}

/** App do Firebase para o tempo real (exige estar logado). */
export async function firebaseApp() {
  const f = await fb();
  await f.auth.authStateReady();
  if (!f.auth.currentUser) throw new Error("sem-login");
  return f.app;
}
