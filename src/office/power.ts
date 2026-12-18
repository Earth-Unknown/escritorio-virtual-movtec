/** Queda de energia: 1 por dia, de segunda a quinta, entre 11h e 17h (horário pelo relógio, igual pra todos), até alguém consertar na Central Cloud. */
export const power = { out: false };

const OUTAGE_MS = 30 * 60 * 1000; // sem conserto, a luz volta sozinha depois de 30 min
const OUTAGE_DAYS = [1, 2, 3, 4]; // segunda a quinta
const FIXED_KEY = "movtec-power-fixed";
const FAILED_KEY = "movtec-power-failed";
const hash = (n: number) => { const x = Math.sin(n * 91.345 + 12.9) * 43758.5453; return x - Math.floor(x); };

export class PowerGrid {
  private fixed = new Set<string>();
  private failed = new Set<string>();
  constructor() {
    try { for (const id of JSON.parse(localStorage.getItem(FIXED_KEY) ?? "[]") as string[]) this.fixed.add(String(id)); } catch { /* ignora */ }
    try { for (const id of JSON.parse(localStorage.getItem(FAILED_KEY) ?? "[]") as string[]) this.failed.add(String(id)); } catch { /* ignora */ }
  }
  private slots(now: number) {
    const d = new Date(now); d.setHours(0, 0, 0, 0);
    const day = Math.floor(d.getTime() / 86400000);
    // TESTE: hoje (sexta 18/12/2026) cai às 15h40. Remover depois do teste.
    if (d.getFullYear() === 2026 && d.getMonth() === 11 && d.getDate() === 18) return [{ id: `${day}-0`, start: d.getTime() + (15 * 60 + 40) * 60000 }];
    if (!OUTAGE_DAYS.includes(d.getDay())) return [];
    return [{ id: `${day}-0`, start: d.getTime() + (11 + hash(day * 3) * 6) * 3600000 }]; // entre 11h e 17h
  }
  /** A queda ativa agora (ou null). */
  current(now: number) {
    return this.slots(now).find(s => now >= s.start && now < s.start + OUTAGE_MS && !this.fixed.has(s.id)) ?? null;
  }
  /** Esta pessoa errou o quiz nessa queda: outra pessoa precisa tentar. */
  fail(id: string) {
    this.failed.add(id);
    try { localStorage.setItem(FAILED_KEY, JSON.stringify([...this.failed].slice(-40))); } catch { /* ignora */ }
  }
  hasFailed(id: string) { return this.failed.has(id); }
  fix(id: string) {
    this.fixed.add(id);
    try { localStorage.setItem(FIXED_KEY, JSON.stringify([...this.fixed].slice(-40))); } catch { /* ignora */ }
  }
}

export const CLOUD_QUESTIONS: { q: string; a: string; wrong: string[] }[] = [
  { q: "Qual serviço do Google Cloud guarda arquivos (objetos) como fotos e backups?", a: "Cloud Storage", wrong: ["Compute Engine", "BigQuery", "Cloud DNS"] },
  { q: "Qual serviço é o data warehouse serverless para analisar grandes volumes com SQL?", a: "BigQuery", wrong: ["Cloud Storage", "Pub/Sub", "Cloud Run"] },
  { q: "Onde criamos máquinas virtuais (VMs) no Google Cloud?", a: "Compute Engine", wrong: ["Cloud Storage", "Firestore", "Cloud Build"] },
  { q: "Qual serviço oferece Kubernetes gerenciado?", a: "GKE (Google Kubernetes Engine)", wrong: ["Cloud Functions", "App Engine Flex", "Cloud Scheduler"] },
  { q: "Qual serviço executa containers sem a gente gerenciar servidores?", a: "Cloud Run", wrong: ["Compute Engine", "Cloud SQL", "Cloud NAT"] },
  { q: "O que controla quem pode fazer o quê em cada recurso?", a: "IAM", wrong: ["VPC", "Cloud CDN", "Pub/Sub"] },
  { q: "Qual serviço é um banco relacional gerenciado (MySQL, PostgreSQL, SQL Server)?", a: "Cloud SQL", wrong: ["Firestore", "Bigtable", "Cloud Storage"] },
  { q: "Qual serviço faz mensageria assíncrona entre sistemas?", a: "Pub/Sub", wrong: ["Cloud SQL", "Cloud Armor", "Cloud Build"] },
  { q: "O que é uma VPC?", a: "Uma rede virtual privada na nuvem", wrong: ["Um tipo de banco de dados", "Um plano de cobrança", "Uma linguagem de programação"] },
  { q: "Na hierarquia de recursos, onde ficam os projetos?", a: "Dentro de pastas ou da organização", wrong: ["Dentro de uma VM", "Dentro de um bucket", "Dentro de uma zona"] },
  { q: "Qual é um banco NoSQL de documentos, com sincronização em tempo real?", a: "Firestore", wrong: ["Cloud SQL", "BigQuery", "Cloud Spanner"] },
  { q: "Qual serviço ajuda a proteger contra DDoS e ataques web (WAF)?", a: "Cloud Armor", wrong: ["Cloud Storage", "Cloud Build", "Cloud Scheduler"] },
  { q: "Qual serviço distribui o tráfego entre várias instâncias?", a: "Cloud Load Balancing", wrong: ["Cloud Logging", "Secret Manager", "Cloud DNS"] },
  { q: "Qual banco relacional é distribuído globalmente com consistência forte?", a: "Cloud Spanner", wrong: ["Cloud SQL", "Firestore", "Memorystore"] },
  { q: "Qual ferramenta de linha de comando gerencia recursos do Google Cloud?", a: "gcloud", wrong: ["kubectl apenas", "npm", "ssh"] },
  { q: "O princípio do menor privilégio diz para:", a: "Dar só as permissões necessárias", wrong: ["Dar acesso total a todos", "Compartilhar uma senha única", "Desligar o IAM"] },
  { q: "Qual classe do Cloud Storage é a mais barata para dados acessados raramente (cerca de 1 vez por ano)?", a: "Archive", wrong: ["Standard", "Nearline", "Autoclass"] },
  { q: "Onde guardar senhas e chaves de API com segurança?", a: "Secret Manager", wrong: ["Num arquivo no código", "Cloud DNS", "Cloud CDN"] },
  { q: "Uma região do Google Cloud é formada por:", a: "Várias zonas", wrong: ["Um único servidor", "Um único bucket", "Apenas um projeto"] },
  { q: "Qual serviço reúne métricas e alertas dos seus recursos?", a: "Cloud Monitoring", wrong: ["Cloud Build", "Cloud Armor", "Pub/Sub"] },
  { q: "Qual serviço controla orçamentos e alertas de gasto?", a: "Cloud Billing", wrong: ["Cloud Logging", "IAM", "Cloud VPN"] },
];
