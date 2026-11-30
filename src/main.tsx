import { createRoot } from "react-dom/client";
import App from "./App";
import "./styles.css";

// Sem StrictMode de propósito: ele monta o escritório duas vezes em dev e abriria duas conexões de voz.
createRoot(document.getElementById("root")!).render(<App />);
